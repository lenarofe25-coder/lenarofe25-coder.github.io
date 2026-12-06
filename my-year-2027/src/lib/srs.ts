import { addDaysKey, todayKey } from "./dates";
import type { SrsState, Word, WordStatus } from "./types";

/** Répétition espacée type Leitner : chaque bonne réponse fait monter d'une boîte, un oubli fait redescendre. */
export const BOX_INTERVALS = [0, 1, 3, 7, 14, 30, 60]; // jours
export const MAX_BOX = BOX_INTERVALS.length - 1;

export type Grade = "again" | "hard" | "good" | "easy";

export function newSrs(today = todayKey()): SrsState {
  return { box: 0, due: today, reps: 0, lapses: 0 };
}

export function review(srs: SrsState, grade: Grade, today = todayKey()): SrsState {
  let box = srs.box;
  let lapses = srs.lapses;
  if (grade === "again") { box = 0; lapses++; }
  else if (grade === "hard") box = Math.max(1, box);
  else if (grade === "good") box = Math.min(MAX_BOX, box + 1);
  else box = Math.min(MAX_BOX, box + 2);
  const interval = grade === "again" ? 0 : grade === "hard" ? Math.max(1, Math.round(BOX_INTERVALS[box] / 2)) : BOX_INTERVALS[box];
  return { box, lapses, reps: srs.reps + 1, due: addDaysKey(today, Math.max(grade === "again" ? 0 : 1, interval)), lastReview: today };
}

export function statusFromSrs(srs: SrsState, grade?: Grade): WordStatus {
  if (grade === "again" || grade === "hard") return "review";
  if (srs.reps === 0) return "new";
  if (srs.box >= 5) return "mastered";
  return "learning";
}

export const masteryFromBox = (box: number) => Math.round((box / MAX_BOX) * 100);

export function applyReview(w: Word, grade: Grade): Word {
  const srs = review(w.srs, grade);
  return { ...w, srs, status: statusFromSrs(srs, grade), mastery: masteryFromBox(srs.box), updatedAt: new Date().toISOString() };
}

/** Quand l'utilisatrice change le statut à la main, on cale la boîte en conséquence. */
export function srsForStatus(status: WordStatus, srs: SrsState): SrsState {
  const today = todayKey();
  if (status === "mastered") return { ...srs, box: 5, due: addDaysKey(today, 30) };
  if (status === "review") return { ...srs, box: 0, due: today };
  if (status === "new") return { ...srs, box: 0, reps: 0, due: today };
  return { ...srs, box: Math.max(1, Math.min(4, srs.box)), due: srs.due };
}

export const isDueWord = (w: Word, today = todayKey()) => w.srs.due <= today;

/* Révisions des chapitres BTS (mêmes boîtes) */
export function nextChapterReview(box: number, grade: Grade, today = todayKey()) {
  const s = review({ box, due: today, reps: 1, lapses: 0 }, grade, today);
  return { box: s.box, nextReview: s.due };
}
