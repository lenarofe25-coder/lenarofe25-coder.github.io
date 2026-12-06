import { DIRS, hoopAt, type PotionRecipe } from "@wg/shared";

/**
 * Pilotes automatiques, utilisés par les tests et la simulation de charge (jamais pour remplacer un
 * vrai joueur dans une partie). Ils ne lisent que ce qu'un joueur verrait : l'état public, plus sa
 * propre recette secrète pour les potions.
 */

/** Direction vers l'anneau suivant. */
export function snitchPilot(r: { x: number; y: number; hoops: number }): { x: number; y: number } {
  const h = hoopAt(r.hoops);
  const dx = h.x - r.x;
  const dy = h.y - r.y;
  const len = Math.hypot(dx, dy) || 1;
  return { x: dx / len, y: dy / len };
}

/** Prochaine action de potion selon l'étape en cours (null = attendre). */
export function potionPilot(
  recipe: PotionRecipe,
  b: { step: number; stirs: number; heat: number; heating: boolean },
): string | null {
  const step = recipe.steps[b.step];
  if (!step) return null;
  if (step.k === "add") return `add:${step.ing}`;
  if (step.k === "stir") return "stir";
  if (!b.heating) return "heat";
  return b.heat >= (step.min + step.max) / 2 ? "stop" : null;
}

/**
 * Plus court chemin dans la grille (murs bit à bit) jusqu'à l'une des cases cibles : renvoie la
 * direction du premier pas, ou null si aucune n'est atteignable.
 */
export function mazeStep(walls: number[], cols: number, from: number, targets: Set<number>): { x: number; y: number } | null {
  if (targets.has(from)) return null;
  const rows = walls.length / cols;
  const prev = new Int32Array(walls.length).fill(-1);
  prev[from] = from;
  const queue = [from];
  for (let qi = 0; qi < queue.length; qi++) {
    const c = queue[qi]!;
    if (targets.has(c)) {
      let cur = c;
      while (prev[cur] !== from) cur = prev[cur]!;
      return { x: (cur % cols) - (from % cols), y: Math.floor(cur / cols) - Math.floor(from / cols) };
    }
    const x = c % cols;
    const y = Math.floor(c / cols);
    for (const d of DIRS) {
      if (walls[c]! & d.bit) continue;
      const nx = x + d.dx;
      const ny = y + d.dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const n = ny * cols + nx;
      if (prev[n] !== -1) continue;
      prev[n] = c;
      queue.push(n);
    }
  }
  return null;
}

/** Bataille : va chercher la relique la plus proche, puis rentre au camp. */
export function housesPilot(
  me: { x: number; y: number; carrying: boolean },
  relics: { x: number; y: number }[],
  base: { x: number; y: number },
): { x: number; y: number } {
  let tx = base.x;
  let ty = base.y;
  if (!me.carrying) {
    let best = Infinity;
    for (const r of relics) {
      const d = Math.hypot(r.x - me.x, r.y - me.y);
      if (d < best) {
        best = d;
        tx = r.x;
        ty = r.y;
      }
    }
    if (best === Infinity) return { x: 0, y: 0 };
  }
  const dx = tx - me.x;
  const dy = ty - me.y;
  const len = Math.hypot(dx, dy) || 1;
  return { x: dx / len, y: dy / len };
}

/**
 * Pilote du labyrinthe : calcule le chemin depuis la case vers laquelle le sorcier se dirige
 * (x, y en cases ; dx, dy sa direction actuelle), pour tourner au bon moment.
 */
export function mazePilot(
  e: { x: number; y: number; dx: number; dy: number },
  walls: number[],
  cols: number,
  targets: Set<number>,
): { x: number; y: number } {
  const cx = e.dx > 0 ? Math.ceil(e.x - 1e-6) : e.dx < 0 ? Math.floor(e.x + 1e-6) : Math.round(e.x);
  const cy = e.dy > 0 ? Math.ceil(e.y - 1e-6) : e.dy < 0 ? Math.floor(e.y + 1e-6) : Math.round(e.y);
  return mazeStep(walls, cols, cy * cols + cx, targets) ?? { x: 0, y: 0 };
}
