import type { StreetProvider, StreetView, Pov } from '../streetview/types';
import {
  bboxAround,
  clamp,
  computeDistance,
  computeHeading,
  computeOffset,
  desiredHeading,
  headingDelta,
  magnitude,
  normalizeHeading,
  stepInterval,
  type LatLng,
  type MoveVector,
} from './geo';

/** Vitesse de rotation (degrés par seconde) quand une commande de rotation est poussée à fond. */
const TURN_SPEED = 110;
const PITCH_SPEED = 70;
/** Distance du point visé quand aucun lien ne part dans la bonne direction. */
const FALLBACK_DISTANCE_M = 15;
const FALLBACK_RADIUS_M = 30;
const LINK_TOLERANCE = 60;
/** Au-delà, une image trouvée autour fait reculer ou part de travers : refusée. */
const FALLBACK_MAX_ANGLE = 75;

export type StepResult = 'link' | 'nearby' | 'blocked';

export interface MovementEvents {
  /** Un pas commence (lancer le fondu). */
  onStepStart?: () => void;
  /** Le pas est terminé : nouvelle image affichée, ou échec. */
  onStepEnd?: (result: StepResult) => void;
}

export interface TurnVector {
  /** Rotation horizontale : -1 (gauche) à 1 (droite). */
  yaw: number;
  /** Rotation verticale : -1 (bas) à 1 (haut). */
  pitch: number;
}

/** Lien le plus proche du cap voulu, dans la tolérance (±60° par défaut). */
export function pickLink<T extends { heading: number }>(links: readonly T[], wanted: number, tolerance = LINK_TOLERANCE): T | null {
  let best: T | null = null;
  let bestDelta = Infinity;
  for (const link of links) {
    if (!Number.isFinite(link.heading)) continue;
    const d = headingDelta(link.heading, wanted);
    if (d <= tolerance && d < bestDelta) {
      best = link;
      bestDelta = d;
    }
  }
  return best;
}

/**
 * Parmi des images trouvées autour du point visé, la plus proche de ce point qui fasse bien
 * avancer dans le cap voulu (pas l'image actuelle, pas derrière, pas trop de travers).
 */
export function pickNearby<T extends LatLng & { id: string }>(
  hits: readonly T[],
  here: LatLng,
  currentId: string | null,
  wanted: number,
  aim: LatLng,
  radius = FALLBACK_RADIUS_M,
): T | null {
  let best: T | null = null;
  let bestD = Infinity;
  for (const h of hits) {
    if (h.id === currentId) continue;
    const fromAim = computeDistance(aim, h);
    if (fromAim > radius) continue;
    if (computeDistance(here, h) < 1) continue;
    if (headingDelta(computeHeading(here, h), wanted) > FALLBACK_MAX_ANGLE) continue;
    if (fromAim < bestD) {
      best = h;
      bestD = fromAim;
    }
  }
  return best;
}

/**
 * Déplacement « façon jeu vidéo » dans une vue immersive dont les commandes natives sont coupées.
 *
 * Plusieurs sources (joystick tactile, clavier, manette) publient chacune leur vecteur ;
 * la plus forte l'emporte pour la marche, les rotations s'additionnent.
 * Tant qu'une source est poussée, les pas s'enchaînent, plus ou moins vite selon la force.
 */
export class MovementController {
  private readonly moves = new Map<string, MoveVector>();
  private readonly turns = new Map<string, TurnVector>();
  private pov: Pov;
  private busy = false;
  private lastStepAt = -Infinity;
  private frame = 0;
  private lastFrameAt = 0;
  private restoringPov = false;
  private destroyed = false;
  private readonly unsubscribe: () => void;

  constructor(
    private readonly view: StreetView,
    private readonly provider: Pick<StreetProvider, 'searchImages'>,
    private readonly events: MovementEvents = {},
  ) {
    this.pov = view.getPov();
    // Glisser sur l'image fait tourner la caméra nativement : on suit ce cap
    // pour que le prochain pas parte bien « devant ».
    this.unsubscribe = view.onPovChange((p) => {
      if (!this.restoringPov) this.pov = { ...p };
    });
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

  destroy(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.frame);
    this.unsubscribe();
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
        pitch: clamp(this.pov.pitch + pitch * PITCH_SPEED * dt, -80, 80),
      };
      this.view.setPov(this.pov);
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
      if (target && !this.destroyed) {
        this.events.onStepStart?.();
        result = (await this.goTo(target.id)) ? target.via : 'blocked';
      }
    } finally {
      this.busy = false;
      if (!this.destroyed) this.events.onStepEnd?.(result);
    }
    return result;
  }

  private async findTarget(wanted: number): Promise<{ id: string; via: StepResult } | null> {
    // 1. Le lien le plus proche du cap voulu (±60°).
    const link = pickLink(this.view.getLinks(), wanted);
    if (link) return { id: link.id, via: 'link' };

    // 2. Sinon, l'image la plus proche d'un point situé 15 m plus loin dans ce cap (rayon 30 m).
    const here = this.view.getPosition();
    if (!here) return null;
    const aim = computeOffset(here, FALLBACK_DISTANCE_M, wanted);
    try {
      const hits = await this.provider.searchImages(bboxAround(aim, FALLBACK_RADIUS_M), 50);
      const hit = pickNearby(hits, here, this.view.getImageId(), wanted, aim);
      return hit ? { id: hit.id, via: 'nearby' } : null;
    } catch {
      return null; // réseau ou quota : on reste sur place
    }
  }

  /** Change d'image en gardant exactement le même regard (pas de saut de vue). */
  private async goTo(id: string): Promise<boolean> {
    this.restoringPov = true;
    try {
      const ok = await this.view.moveTo(id);
      // Les rotations faites pendant le chargement sont déjà dans this.pov.
      this.view.setPov(this.pov);
      return ok;
    } finally {
      // On laisse passer les événements de regard provoqués par setPov avant de réécouter la souris.
      requestAnimationFrame(() => {
        this.restoringPov = false;
      });
    }
  }
}
