import {
  addDays, differenceInCalendarDays, endOfMonth, endOfWeek, format, getISODay, isValid, parseISO,
  startOfMonth, startOfWeek, eachDayOfInterval, startOfYear, endOfYear, getDaysInYear, subDays,
} from "date-fns";
import { fr } from "date-fns/locale";
import type { ISODate } from "./types";

/** Toutes les dates sont des clés locales "yyyy-MM-dd" : pas de décalage de fuseau horaire. */
export const toKey = (d: Date): ISODate => format(d, "yyyy-MM-dd");
export const fromKey = (k: ISODate): Date => {
  const d = parseISO(k);
  return isValid(d) ? d : new Date();
};
export const todayKey = () => toKey(new Date());
export const isoDay = (k: ISODate) => getISODay(fromKey(k)); // 1 = lundi

export const fmt = (k: ISODate | Date, pattern: string) =>
  format(typeof k === "string" ? fromKey(k) : k, pattern, { locale: fr });

export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const longDate = (k: ISODate) => cap(fmt(k, "EEEE d MMMM yyyy"));
export const shortDate = (k: ISODate) => fmt(k, "d MMM");
export const timeOf = (iso: string) => format(new Date(iso), "HH:mm");

export const WEEKDAYS = [
  { iso: 1, short: "Lun", long: "Lundi", letter: "L" },
  { iso: 2, short: "Mar", long: "Mardi", letter: "M" },
  { iso: 3, short: "Mer", long: "Mercredi", letter: "M" },
  { iso: 4, short: "Jeu", long: "Jeudi", letter: "J" },
  { iso: 5, short: "Ven", long: "Vendredi", letter: "V" },
  { iso: 6, short: "Sam", long: "Samedi", letter: "S" },
  { iso: 7, short: "Dim", long: "Dimanche", letter: "D" },
];
export const MONTHS = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];
export const MONTHS_SHORT = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

export type Period = "day" | "week" | "month" | "year";
export interface Range {
  from: ISODate;
  to: ISODate;
}

export function rangeFor(period: Period, anchor: ISODate): Range {
  const d = fromKey(anchor);
  switch (period) {
    case "day":
      return { from: anchor, to: anchor };
    case "week":
      return { from: toKey(startOfWeek(d, { weekStartsOn: 1 })), to: toKey(endOfWeek(d, { weekStartsOn: 1 })) };
    case "month":
      return { from: toKey(startOfMonth(d)), to: toKey(endOfMonth(d)) };
    case "year":
      return { from: toKey(startOfYear(d)), to: toKey(endOfYear(d)) };
  }
}

/** Période précédente de même longueur (pour les comparaisons). */
export function previousRange(period: Period, anchor: ISODate): Range {
  const d = fromKey(anchor);
  const prev =
    period === "day" ? subDays(d, 1)
    : period === "week" ? subDays(d, 7)
    : period === "month" ? new Date(d.getFullYear(), d.getMonth() - 1, 1)
    : new Date(d.getFullYear() - 1, 0, 1);
  return rangeFor(period, toKey(prev));
}

export const inRange = (k: ISODate, r: Range) => k >= r.from && k <= r.to;
export const daysIn = (r: Range): ISODate[] =>
  eachDayOfInterval({ start: fromKey(r.from), end: fromKey(r.to) }).map(toKey);

export const addDaysKey = (k: ISODate, n: number) => toKey(addDays(fromKey(k), n));
export const diffDays = (a: ISODate, b: ISODate) => differenceInCalendarDays(fromKey(a), fromKey(b));

export function yearProgress(year: number, now = new Date()) {
  const start = new Date(year, 0, 1);
  const total = getDaysInYear(start);
  const elapsed = differenceInCalendarDays(now, start) + 1;
  if (elapsed <= 0) return { pct: 0, day: 0, total, daysLeft: total, before: -elapsed + 1 };
  if (elapsed > total) return { pct: 100, day: total, total, daysLeft: 0, before: 0 };
  return { pct: (elapsed / total) * 100, day: elapsed, total, daysLeft: total - elapsed, before: 0 };
}

/** Durées lisibles : 1 h 05, 45 min, 0 min. */
export function fmtDuration(seconds: number, opts: { compact?: boolean } = {}): string {
  const mins = Math.round(seconds / 60);
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (opts.compact) return m ? `${h}h${String(m).padStart(2, "0")}` : `${h}h`;
  return m ? `${h} h ${String(m).padStart(2, "0")}` : `${h} h`;
}
export const fmtHours = (seconds: number) => {
  const h = seconds / 3600;
  return h >= 10 ? `${Math.round(h)} h` : `${h.toFixed(1).replace(".", ",")} h`;
};
export function fmtClock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const p = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${p(m)}:${p(sec)}` : `${p(m)}:${p(sec)}`;
}
