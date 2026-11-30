// Calculs purs (sans Google Maps) utilisés par le module de déplacement : testables avec Vitest.

/** Ramène un angle dans [0, 360). */
export function normalizeHeading(deg: number): number {
  const h = deg % 360;
  return h < 0 ? h + 360 : h;
}

/** Écart angulaire absolu entre deux caps, dans [0, 180]. */
export function headingDelta(a: number, b: number): number {
  const d = Math.abs(normalizeHeading(a) - normalizeHeading(b));
  return d > 180 ? 360 - d : d;
}

/** Vecteur de déplacement : x = latéral (droite > 0), y = avant (avant > 0), chacun dans [-1, 1]. */
export interface MoveVector {
  x: number;
  y: number;
}

export function magnitude(v: MoveVector): number {
  return Math.min(1, Math.hypot(v.x, v.y));
}

/**
 * Angle du joystick par rapport au regard, en degrés, sens horaire comme un cap :
 * haut = 0, droite = 90, bas = 180, gauche = 270.
 */
export function joystickAngle(v: MoveVector): number {
  return normalizeHeading((Math.atan2(v.x, v.y) * 180) / Math.PI);
}

/** Cap voulu = cap de la caméra + angle du joystick. */
export function desiredHeading(povHeading: number, v: MoveVector): number {
  return normalizeHeading(povHeading + joystickAngle(v));
}

export const DEAD_ZONE = 0.18;
export const SLOWEST_STEP_MS = 700;
export const FASTEST_STEP_MS = 250;

/**
 * Intervalle entre deux pas selon la force du joystick : 700 ms juste après la zone morte,
 * 250 ms poussé à fond. Renvoie Infinity sous la zone morte (pas de pas).
 */
export function stepInterval(force: number, deadZone = DEAD_ZONE): number {
  if (force < deadZone) return Infinity;
  const t = Math.min(1, (force - deadZone) / (1 - deadZone));
  return Math.round(SLOWEST_STEP_MS - (SLOWEST_STEP_MS - FASTEST_STEP_MS) * t);
}

export interface LinkLike {
  pano?: string | null;
  heading?: number | null;
}

/**
 * Parmi les liens du panorama, celui dont le cap est le plus proche du cap voulu,
 * dans la tolérance donnée (±60° par défaut). `null` si aucun ne convient.
 */
export function pickLink<T extends LinkLike>(
  links: readonly (T | null | undefined)[],
  wanted: number,
  tolerance = 60,
): T | null {
  let best: T | null = null;
  let bestDelta = Infinity;
  for (const link of links) {
    if (!link?.pano || link.heading == null) continue;
    const d = headingDelta(link.heading, wanted);
    if (d <= tolerance && d < bestDelta) {
      best = link;
      bestDelta = d;
    }
  }
  return best;
}

/** Applique une zone morte radiale à un stick (manette) et remet l'amplitude à l'échelle [0, 1]. */
export function applyRadialDeadZone(x: number, y: number, deadZone = 0.15): MoveVector {
  const m = Math.hypot(x, y);
  if (m < deadZone) return { x: 0, y: 0 };
  const scaled = Math.min(1, (m - deadZone) / (1 - deadZone));
  return { x: (x / m) * scaled, y: (y / m) * scaled };
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}
