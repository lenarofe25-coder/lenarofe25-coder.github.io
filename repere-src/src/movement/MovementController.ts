import {
  clamp,
  desiredHeading,
  headingDelta,
  magnitude,
  normalizeHeading,
  pickLink,
  stepInterval,
  type MoveVector,
} from './geo';

/** Vitesse de rotation (degrés par seconde) quand une commande de rotation est poussée à fond. */
const TURN_SPEED = 110;
const PITCH_SPEED = 70;
/** Distance du point visé quand aucun lien ne part dans la bonne direction. */
const FALLBACK_DISTANCE_M = 15;
const FALLBACK_RADIUS_M = 30;
const LINK_TOLERANCE = 60;
/** Au-delà, on considère que le panorama ne s'est jamais chargé et on débloque. */
const STEP_TIMEOUT_MS = 4000;

export type StepResult = 'link' | 'nearby' | 'blocked';

export interface MovementEvents {
  /** Un pas commence (lancer le fondu). */
  onStepStart?: () => void;
  /** Le pas est terminé : nouveau panorama affiché, ou échec. */
  onStepEnd?: (result: StepResult) => void;
  /** Nouveau panorama atteint. */
  onMoved?: (pano: string, position: google.maps.LatLng | null) => void;
}

export interface TurnVector {
  /** Rotation horizontale : -1 (gauche) à 1 (droite). */
  yaw: number;
  /** Rotation verticale : -1 (bas) à 1 (haut). */
  pitch: number;
}

/**
 * Déplacement « façon jeu vidéo » dans un StreetViewPanorama dont les contrôles natifs sont coupés.
 *
 * Plusieurs sources (joystick tactile, clavier, manette) publient chacune leur vecteur ;
 * la plus forte l'emporte pour la marche, les rotations s'additionnent.
 * Tant qu'une source est poussée, les pas s'enchaînent, plus ou moins vite selon la force.
 */
export class MovementController {
  private readonly moves = new Map<string, MoveVector>();
  private readonly turns = new Map<string, TurnVector>();
  private pov: google.maps.StreetViewPov;
  private busy = false;
  private lastStepAt = -Infinity;
  private frame = 0;
  private lastFrameAt = 0;
  private restoringPov = false;
  private destroyed = false;
  private readonly listeners: google.maps.MapsEventListener[] = [];

  constructor(
    private readonly panorama: google.maps.StreetViewPanorama,
    private readonly service: google.maps.StreetViewService,
    private readonly events: MovementEvents = {},
  ) {
    this.pov = { ...panorama.getPov() };
    // La souris ou le doigt qui glisse sur le panorama fait tourner la caméra nativement :
    // on suit ce cap pour que le prochain pas parte bien « devant ».
    this.listeners.push(
      panorama.addListener('pov_changed', () => {
        if (this.restoringPov) return;
        const p = panorama.getPov();
        this.pov = { heading: p.heading, pitch: p.pitch };
      }),
    );
    this.frame = requestAnimationFrame(this.tick);
  }

  /** Vecteur de marche d'une source (x latéral, y avant). `{0,0}` pour la relâcher. */
  setMove(source: string, v: MoveVector): void {
    if (v.x === 0 && v.y === 0) this.moves.delete(source);
    else this.moves.set(source, v);
  }

  /** Vitesse de rotation d'une source. */
  setTurn(source: string, t: TurnVector): void {
    if (t.yaw === 0 && t.pitch === 0) this.turns.delete(source);
    else this.turns.set(source, t);
  }

  /** Relâche toutes les commandes (perte de focus, changement d'écran…). */
  releaseAll(): void {
    this.moves.clear();
    this.turns.clear();
  }

  get isStepping(): boolean {
    return this.busy;
  }

  destroy(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.frame);
    this.listeners.forEach((l) => l.remove());
    this.releaseAll();
  }

  private strongestMove(): MoveVector | null {
    let best: MoveVector | null = null;
    let bestMag = 0;
    for (const v of this.moves.values()) {
      const m = magnitude(v);
      if (m > bestMag) {
        best = v;
        bestMag = m;
      }
    }
    return best;
  }

  private tick = (now: number): void => {
    if (this.destroyed) return;
    const dt = this.lastFrameAt ? Math.min(0.1, (now - this.lastFrameAt) / 1000) : 0;
    this.lastFrameAt = now;

    // 1. Rotation continue de la caméra.
    let yaw = 0;
    let pitch = 0;
    for (const t of this.turns.values()) {
      yaw += t.yaw;
      pitch += t.pitch;
    }
    yaw = clamp(yaw, -1, 1);
    pitch = clamp(pitch, -1, 1);
    if ((yaw !== 0 || pitch !== 0) && dt > 0) {
      this.pov = {
        heading: normalizeHeading(this.pov.heading + yaw * TURN_SPEED * dt),
        pitch: clamp(this.pov.pitch + pitch * PITCH_SPEED * dt, -85, 85),
      };
      this.panorama.setPov(this.pov);
    }

    // 2. Enchaînement des pas tant qu'une commande de marche est maintenue.
    const move = this.strongestMove();
    if (move && !this.busy) {
      // Recalculé à chaque image : pousser plus fort raccourcit tout de suite l'attente.
      const interval = stepInterval(magnitude(move));
      if (now - this.lastStepAt >= interval) {
        this.lastStepAt = now;
        void this.step(move);
      }
    } else if (!move) {
      // Relâché puis repoussé : le premier pas part immédiatement.
      this.lastStepAt = -Infinity;
    }

    this.frame = requestAnimationFrame(this.tick);
  };

  /** Un pas dans la direction du vecteur, relativement au regard actuel. */
  async step(move: MoveVector): Promise<StepResult> {
    if (this.busy) return 'blocked';
    this.busy = true;
    const wanted = desiredHeading(this.pov.heading, move);
    let result: StepResult = 'blocked';
    try {
      const target = await this.findTarget(wanted);
      if (target) {
        this.events.onStepStart?.();
        const moved = await this.goTo(target.pano);
        result = moved ? target.via : 'blocked';
      }
    } finally {
      this.busy = false;
      this.events.onStepEnd?.(result);
    }
    return result;
  }

  private async findTarget(wanted: number): Promise<{ pano: string; via: StepResult } | null> {
    // 1. Le lien le plus proche du cap voulu (±60°).
    const link = pickLink(this.panorama.getLinks() ?? [], wanted, LINK_TOLERANCE);
    if (link?.pano) return { pano: link.pano, via: 'link' };

    // 2. Sinon, le panorama le plus proche d'un point situé 15 m plus loin dans ce cap.
    const here = this.panorama.getPosition();
    if (!here) return null;
    const spherical = google.maps.geometry.spherical;
    const location = spherical.computeOffset(here, FALLBACK_DISTANCE_M, wanted);
    try {
      const { data } = await this.service.getPanorama({
        location,
        radius: FALLBACK_RADIUS_M,
        preference: google.maps.StreetViewPreference.NEAREST,
        ...streetViewSourceOption(),
      });
      const pano = data.location?.pano;
      const there = data.location?.latLng;
      if (!pano || pano === this.panorama.getPano() || !there) return null;
      // On refuse un panorama qui ferait reculer ou partir de travers.
      const distance = spherical.computeDistanceBetween(here, there);
      if (distance < 1) return null;
      if (headingDelta(spherical.computeHeading(here, there), wanted) > 75) return null;
      return { pano, via: 'nearby' };
    } catch {
      return null; // ZERO_RESULTS : rien par là.
    }
  }

  /** Change de panorama en gardant exactement le même regard (pas de saut de vue). */
  private goTo(pano: string): Promise<boolean> {
    return new Promise((resolve) => {
      const keep = { ...this.pov };
      this.restoringPov = true;
      let done = false;
      const finish = (ok: boolean) => {
        if (done) return;
        done = true;
        listener.remove();
        clearTimeout(timer);
        // Les rotations faites pendant le chargement sont déjà dans this.pov.
        this.panorama.setPov(this.pov);
        // On laisse passer le pov_changed provoqué par setPov avant de réécouter la souris.
        requestAnimationFrame(() => {
          this.restoringPov = false;
        });
        if (ok) this.events.onMoved?.(pano, this.panorama.getPosition());
        resolve(ok);
      };
      const listener = this.panorama.addListener('pano_changed', () => {
        if (this.panorama.getPano() === pano) finish(true);
      });
      const timer = setTimeout(() => finish(this.panorama.getPano() === pano), STEP_TIMEOUT_MS);
      this.pov = keep;
      this.panorama.setPano(pano);
      this.panorama.setPov(keep);
    });
  }
}

/**
 * Seules les images Google (pas les photos sphériques d'utilisateurs, souvent en intérieur).
 * `sources` est récent ; `source: OUTDOOR` sert de repli sur les anciennes versions de l'API.
 */
export function streetViewSourceOption(): Pick<google.maps.StreetViewLocationRequest, 'sources' | 'source'> {
  const sv = google.maps as unknown as { StreetViewSource?: { GOOGLE?: string; OUTDOOR?: string } };
  if (sv.StreetViewSource?.GOOGLE) {
    return { sources: [sv.StreetViewSource.GOOGLE as google.maps.StreetViewSource] };
  }
  if (sv.StreetViewSource?.OUTDOOR) {
    return { source: sv.StreetViewSource.OUTDOOR as google.maps.StreetViewSource };
  }
  return {};
}
