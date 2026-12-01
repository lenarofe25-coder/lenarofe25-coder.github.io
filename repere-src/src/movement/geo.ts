// Calculs purs (sans dépendance au fournisseur d'images) utilisés par le module de déplacement : testables avec Vitest.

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

// ---------- Géométrie sphérique (remplace google.maps.geometry.spherical) ----------

export interface LatLng {
  lat: number;
  lng: number;
}

const EARTH_RADIUS_M = 6371008.8;
const toRad = (d: number) => (d * Math.PI) / 180;
const toDeg = (r: number) => (r * 180) / Math.PI;

/** Point situé à `distance` mètres de `from`, dans le cap `heading` (degrés, sens horaire depuis le nord). */
export function computeOffset(from: LatLng, distance: number, heading: number): LatLng {
  const d = distance / EARTH_RADIUS_M;
  const h = toRad(heading);
  const la = toRad(from.lat);
  const lo = toRad(from.lng);
  const la2 = Math.asin(Math.sin(la) * Math.cos(d) + Math.cos(la) * Math.sin(d) * Math.cos(h));
  const lo2 = lo + Math.atan2(Math.sin(h) * Math.sin(d) * Math.cos(la), Math.cos(d) - Math.sin(la) * Math.sin(la2));
  return { lat: toDeg(la2), lng: ((toDeg(lo2) + 540) % 360) - 180 };
}

/** Cap de `a` vers `b`, dans [0, 360). */
export function computeHeading(a: LatLng, b: LatLng): number {
  const la1 = toRad(a.lat);
  const la2 = toRad(b.lat);
  const dl = toRad(b.lng - a.lng);
  const y = Math.sin(dl) * Math.cos(la2);
  const x = Math.cos(la1) * Math.sin(la2) - Math.sin(la1) * Math.cos(la2) * Math.cos(dl);
  return normalizeHeading(toDeg(Math.atan2(y, x)));
}

/** Distance en mètres (haversine). */
export function computeDistance(a: LatLng, b: LatLng): number {
  const dla = toRad(b.lat - a.lat);
  const dlo = toRad(b.lng - a.lng);
  const s = Math.sin(dla / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dlo / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(s));
}

/** Boîte [ouest, sud, est, nord] de demi-côté `halfSize` mètres autour d'un point. */
export function bboxAround(p: LatLng, halfSize: number): [number, number, number, number] {
  const dLat = toDeg(halfSize / EARTH_RADIUS_M);
  const dLng = dLat / Math.max(0.01, Math.cos(toRad(p.lat)));
  return [p.lng - dLng, p.lat - dLat, p.lng + dLng, p.lat + dLat];
}
