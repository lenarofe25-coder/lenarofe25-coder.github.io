import { db, stamp } from "./db";
import { addDaysKey, daysIn, fromKey, isoDay, rangeFor, toKey, todayKey } from "./dates";
import { startOfWeek } from "date-fns";
import type { Habit, HabitLog, ISODate, Range } from "./types-extra";

/** Une habitude est-elle attendue ce jour-là ? Les jours de repos ne sont jamais attendus (sauf choix explicite). */
export function isDue(h: Habit, date: ISODate, restDays: number[]): boolean {
  if (date < h.createdAt.slice(0, 10)) return false;
  const wd = isoDay(date);
  switch (h.frequency.type) {
    case "daily":
      return !restDays.includes(wd);
    case "weekdays":
      return h.frequency.days.includes(wd);
    case "weekly":
      return !restDays.includes(wd); // affichée les jours actifs, objectif compté par semaine
  }
}

export async function toggleHabit(habitId: string, date: ISODate) {
  await db.transaction("rw", db.habitLogs, async () => {
    const existing = await db.habitLogs.where("[habitId+date]").equals([habitId, date]).first();
    if (existing) await db.habitLogs.delete(existing.id);
    else await db.habitLogs.add(stamp({ habitId, date }) as HabitLog);
  });
}

const weekKey = (d: ISODate) => toKey(startOfWeek(fromKey(d), { weekStartsOn: 1 }));

export interface HabitStats {
  total: number;
  rate: number; // 0-1 sur la période
  expected: number;
  done: number;
  streak: number;
  best: number;
  unit: "jours" | "semaines";
}

/** Statistiques d'une habitude sur une période (jusqu'à aujourd'hui au plus). */
export function habitStats(h: Habit, logs: HabitLog[], restDays: number[], range: Range, today = todayKey()): HabitStats {
  const doneSet = new Set(logs.filter((l) => l.habitId === h.id).map((l) => l.date));
  const created = h.createdAt.slice(0, 10);
  const total = doneSet.size;
  const end = range.to < today ? range.to : today;

  if (h.frequency.type === "weekly") {
    const times = Math.max(1, h.frequency.times);
    const countWeek = (wk: ISODate) => daysIn({ from: wk, to: addDaysKey(wk, 6) }).filter((d) => doneSet.has(d)).length;
    // taux sur la période
    let expected = 0, done = 0;
    if (range.from <= end) {
      const weeks = new Set(daysIn({ from: range.from < created ? created : range.from, to: end }).map(weekKey));
      for (const wk of weeks) { expected += times; done += Math.min(times, countWeek(wk)); }
    }
    // séries en semaines
    const allWeeks: ISODate[] = [];
    for (let wk = weekKey(created); wk <= weekKey(today); wk = addDaysKey(wk, 7)) allWeeks.push(wk);
    let best = 0, run = 0;
    for (const wk of allWeeks) { if (countWeek(wk) >= times) { run++; best = Math.max(best, run); } else if (wk !== weekKey(today)) run = 0; }
    let streak = 0;
    for (let i = allWeeks.length - 1; i >= 0; i--) {
      const ok = countWeek(allWeeks[i]) >= times;
      if (ok) streak++;
      else if (i === allWeeks.length - 1) continue; // semaine en cours pas encore finie
      else break;
    }
    return { total, expected, done, rate: expected ? done / expected : 0, streak, best, unit: "semaines" };
  }

  let expected = 0, done = 0;
  if (range.from <= end) {
    for (const d of daysIn({ from: range.from, to: end })) {
      if (isDue(h, d, restDays)) { expected++; if (doneSet.has(d)) done++; }
    }
  }
  // séries : on ne compte que les jours attendus ; les jours de repos / non prévus ne cassent pas la série
  let best = 0, run = 0;
  if (created <= today) {
    for (const d of daysIn({ from: created, to: today })) {
      if (!isDue(h, d, restDays)) continue;
      if (doneSet.has(d)) { run++; best = Math.max(best, run); }
      else if (d !== today) run = 0;
    }
  }
  let streak = 0;
  for (let d = today, guard = 0; d >= created && guard < 800; d = addDaysKey(d, -1), guard++) {
    if (!isDue(h, d, restDays)) continue;
    if (doneSet.has(d)) streak++;
    else if (d === today) continue; // aujourd'hui pas encore coché : la série n'est pas cassée
    else break;
  }
  return { total, expected, done, rate: expected ? done / expected : 0, streak, best, unit: "jours" };
}

export function monthlyHabitRates(habits: Habit[], logs: HabitLog[], restDays: number[], year: number) {
  return Array.from({ length: 12 }, (_, m) => {
    const r = rangeFor("month", toKey(new Date(year, m, 1)));
    let exp = 0, done = 0;
    for (const h of habits) { const s = habitStats(h, logs, restDays, r); exp += s.expected; done += s.done; }
    return { month: m, rate: exp ? done / exp : null, done, expected: exp };
  });
}
