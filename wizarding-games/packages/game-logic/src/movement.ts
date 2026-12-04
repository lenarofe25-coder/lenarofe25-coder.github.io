import { HALL } from "@wg/shared";

export interface Mover {
  x: number;
  y: number;
  /** Direction demandée, norme ≤ 1. */
  inputX: number;
  inputY: number;
  facing: number;
}

/** Normalise une direction de joystick ; rejette les valeurs non numériques. */
export function sanitizeDirection(x: unknown, y: unknown): { x: number; y: number } | null {
  if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  const len = Math.hypot(x, y);
  if (len < 0.08) return { x: 0, y: 0 }; // zone morte
  const k = len > 1 ? 1 / len : 1;
  return { x: x * k, y: y * k };
}

/** Avance un sorcier de `dtMs` sur le sol de la Grande Salle (bornes incluses). */
export function stepMover(m: Mover, dtMs: number, speed: number = HALL.speed): void {
  const dt = Math.min(dtMs, 200) / 1000;
  m.x = clamp(m.x + m.inputX * speed * dt, HALL.floor.minX, HALL.floor.maxX);
  // La profondeur se parcourt un peu moins vite : effet de perspective.
  m.y = clamp(m.y + m.inputY * speed * 0.7 * dt, HALL.floor.minY, HALL.floor.maxY);
  if (m.inputX > 0.15) m.facing = 1;
  else if (m.inputX < -0.15) m.facing = -1;
}

/** Position d'arrivée d'un nouvel élève : répartis sur la largeur, à l'avant de la salle. */
export function spawnPoint(order: number): { x: number; y: number } {
  const slots = 12;
  const i = order % slots;
  const span = HALL.floor.maxX - HALL.floor.minX - 200;
  return { x: HALL.floor.minX + 100 + (span * (i + 0.5)) / slots, y: HALL.floor.maxY - 60 - (i % 2) * 70 };
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}
