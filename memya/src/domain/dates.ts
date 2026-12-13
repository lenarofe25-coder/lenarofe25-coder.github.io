/**
 * Dates « calendaires » au format AAAA-MM-JJ, en heure locale.
 * Les révisions se planifient au jour près : on évite ainsi les décalages de fuseau.
 */

export type DayString = string;

const pad = (n: number) => String(n).padStart(2, '0');

export function toDay(date: Date): DayString {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function fromDay(day: DayString): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0); // midi : insensible aux changements d'heure
}

export function today(now: Date = new Date()): DayString {
  return toDay(now);
}

export function addDays(day: DayString, n: number): DayString {
  const d = fromDay(day);
  d.setDate(d.getDate() + n);
  return toDay(d);
}

/** Nombre de jours de `a` à `b` (positif si b est après a). */
export function diffDays(a: DayString, b: DayString): number {
  return Math.round((fromDay(b).getTime() - fromDay(a).getTime()) / 86_400_000);
}

/** 0 = lundi … 6 = dimanche. */
export function weekdayIndex(day: DayString): number {
  return (fromDay(day).getDay() + 6) % 7;
}

const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const WEEKDAYS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

export function formatDay(day: DayString, ref: DayString = today()): string {
  const delta = diffDays(ref, day);
  if (delta === 0) return "aujourd'hui";
  if (delta === 1) return 'demain';
  if (delta === -1) return 'hier';
  const d = fromDay(day);
  if (delta > 1 && delta < 7) return WEEKDAYS[weekdayIndex(day)];
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export function formatLongDay(day: DayString): string {
  const d = fromDay(day);
  return `${WEEKDAYS[weekdayIndex(day)]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function isValidDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  return toDay(fromDay(value)) === value;
}
