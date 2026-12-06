import { addDaysKey, daysIn, fmtDuration, fmtHours, inRange, MONTHS, rangeFor, toKey, todayKey, type Range } from "./dates";
import type { AppData } from "./data";
import { habitStats } from "./habits";
import type { Activity, ActivityKind, TimeSession } from "./types";

/* ------------------------------------------------------------------ */
/*  Toutes les statistiques sont calculées à partir des données saisies. */
/* ------------------------------------------------------------------ */

export const sumSeconds = (s: TimeSession[]) => s.reduce((a, b) => a + b.seconds, 0);
export const sessionsIn = (d: AppData, r: Range) => d.sessions.filter((s) => inRange(s.date, r));

export function activityByKind(d: AppData, kind: ActivityKind): Activity | undefined {
  return d.activities.find((a) => a.kind === kind);
}

export function timeByActivity(d: AppData, r: Range) {
  const map = new Map<string, number>();
  for (const s of sessionsIn(d, r)) map.set(s.activityId, (map.get(s.activityId) ?? 0) + s.seconds);
  return d.activities
    .map((a) => ({ activity: a, seconds: map.get(a.id) ?? 0 }))
    .filter((x) => x.seconds > 0 || !x.activity.archived)
    .sort((a, b) => b.seconds - a.seconds);
}

export function kindTime(d: AppData, kind: ActivityKind, r: Range) {
  const ids = new Set(d.activities.filter((a) => a.kind === kind).map((a) => a.id));
  return sumSeconds(sessionsIn(d, r).filter((s) => ids.has(s.activityId)));
}

/** Série temporelle empilée par activité (par jour, ou par mois pour l'année). */
export function timeSeries(d: AppData, r: Range, by: "day" | "month") {
  const sessions = sessionsIn(d, r);
  if (by === "month") {
    const year = Number(r.from.slice(0, 4));
    return Array.from({ length: 12 }, (_, m) => {
      const row: Record<string, number | string> = { label: MONTHS[m].slice(0, 3), key: `${year}-${String(m + 1).padStart(2, "0")}` };
      for (const a of d.activities) row[a.id] = 0;
      for (const s of sessions) if (Number(s.date.slice(5, 7)) === m + 1) row[s.activityId] = (Number(row[s.activityId]) || 0) + s.seconds / 60;
      return row;
    });
  }
  return daysIn(r).map((day) => {
    const row: Record<string, number | string> = { label: day.slice(8), key: day };
    for (const a of d.activities) row[a.id] = 0;
    for (const s of sessions) if (s.date === day) row[s.activityId] = (Number(row[s.activityId]) || 0) + s.seconds / 60;
    return row;
  });
}

/* ---------- Lecture ---------- */
export function readingStats(d: AppData, r: Range) {
  const finished = d.books.filter((b) => b.status === "finished" && b.endDate && inRange(b.endDate, r));
  const started = d.books.filter((b) => b.startDate && inRange(b.startDate, r));
  const abandoned = d.books.filter((b) => b.status === "abandoned" && inRange(b.endDate ?? b.updatedAt.slice(0, 10), r));
  const logs = d.readingLogs.filter((l) => inRange(l.date, r));
  const pages = logs.reduce((a, l) => a + l.pages, 0);
  const genres = new Map<string, number>();
  for (const b of d.books.filter((b) => b.status === "finished" || b.status === "reading")) {
    const g = b.genre.trim() || "Sans genre";
    genres.set(g, (genres.get(g) ?? 0) + 1);
  }
  return {
    finished, started, abandoned, pages, sessions: logs.length,
    avgPages: logs.length ? Math.round(pages / logs.length) : 0,
    seconds: kindTime(d, "reading", r),
    genres: [...genres.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value),
  };
}

/** Pages lues d'un livre et pourcentage. */
export function bookProgress(d: AppData, bookId: string) {
  const book = d.books.find((b) => b.id === bookId);
  const logs = d.readingLogs.filter((l) => l.bookId === bookId);
  const maxPage = logs.reduce((a, l) => Math.max(a, l.endPage), 0);
  const total = book?.totalPages ?? 0;
  const current = book?.status === "finished" ? total : Math.min(total || maxPage, maxPage);
  return { current, total, pct: total ? Math.min(100, (current / total) * 100) : 0, logs, seconds: sumSeconds(d.sessions.filter((s) => s.refType === "book" && s.refId === bookId)) };
}

/* ---------- Anglais ---------- */
export function englishStats(d: AppData, r: Range) {
  const words = d.words.filter((w) => inRange(w.date, r));
  return {
    words: words.length,
    totalWords: d.words.length,
    mastered: d.words.filter((w) => w.status === "mastered").length,
    lessons: d.grammar.filter((g) => inRange(g.date, r)).length,
    listeningMin: d.listening.filter((l) => inRange(l.date, r)).reduce((a, l) => a + l.minutes, 0),
    speakingMin: d.speaking.filter((l) => inRange(l.date, r)).reduce((a, l) => a + l.minutes, 0),
    texts: d.writing.filter((l) => inRange(l.date, r)).length,
    writtenWords: d.writing.filter((l) => inRange(l.date, r)).reduce((a, l) => a + l.wordCount, 0),
    seconds: kindTime(d, "english", r),
  };
}

/* ---------- Tricot ---------- */
export function knitStats(d: AppData, r: Range) {
  const started = d.knitProjects.filter((p) => p.startDate && inRange(p.startDate, r));
  const finished = d.knitProjects.filter((p) => p.status === "finished" && p.endDate && inRange(p.endDate, r));
  const techniques = new Set<string>();
  for (const l of d.knitLogs.filter((l) => inRange(l.date, r))) l.techniquesLearned.forEach((t) => t.trim() && techniques.add(t.trim().toLowerCase()));
  return {
    started, finished,
    inProgress: d.knitProjects.filter((p) => p.status === "inprogress"),
    techniques: [...techniques],
    yarn: finished.reduce((a, p) => a + (p.yarnQuantity || 0), 0),
    rows: d.knitLogs.filter((l) => inRange(l.date, r)).reduce((a, l) => a + l.rows, 0),
    seconds: kindTime(d, "knitting", r),
  };
}

/* ---------- BTS ---------- */
export const note20 = (score: number, outOf: number) => (outOf > 0 ? (score / outOf) * 20 : 0);

export function studyStats(d: AppData, r: Range) {
  const study = activityByKind(d, "study");
  const sessions = sessionsIn(d, r).filter((s) => s.activityId === study?.id);
  const chapterSubject = new Map(d.chapters.map((c) => [c.id, c.subjectId]));
  const bySubject = new Map<string, number>();
  for (const s of sessions) {
    const sub = s.refType === "subject" ? s.refId : s.refType === "chapter" ? chapterSubject.get(s.refId ?? "") : undefined;
    const k = sub ?? "other";
    bySubject.set(k, (bySubject.get(k) ?? 0) + s.seconds);
  }
  const graded = d.studyItems.filter((i) => i.score != null && inRange(i.date, r)).sort((a, b) => a.date.localeCompare(b.date));
  const avg = graded.length ? graded.reduce((a, i) => a + note20(i.score ?? 0, i.outOf), 0) / graded.length : null;
  const mastered = d.chapters.filter((c) => c.status === "mastered");
  return {
    seconds: sumSeconds(sessions),
    bySubject: [
      ...d.subjects.map((s) => ({ id: s.id, name: s.name, color: s.color, seconds: bySubject.get(s.id) ?? 0 })),
      ...(bySubject.get("other") ? [{ id: "other", name: "Non classé", color: "#D8CFC4", seconds: bySubject.get("other") ?? 0 }] : []),
    ],
    mastered: mastered.length,
    masteredInRange: mastered.filter((c) => inRange(c.updatedAt.slice(0, 10), r)).length,
    chapters: d.chapters.length,
    exercises: d.studyItems.filter((i) => i.kind === "exercise" && inRange(i.date, r)).length,
    mocks: d.studyItems.filter((i) => i.kind === "mock" && inRange(i.date, r)).length,
    logs: d.studyLogs.filter((l) => inRange(l.date, r)).length,
    avg,
    grades: graded.map((i) => ({ date: i.date, value: Math.round(note20(i.score ?? 0, i.outOf) * 10) / 10, title: i.title, subjectId: i.subjectId })),
    progress: d.chapters.length ? d.chapters.reduce((a, c) => a + ({ tolearn: 0, inprogress: 0.35, toreview: 0.7, mastered: 1 }[c.status]), 0) / d.chapters.length : 0,
  };
}

/* ---------- Planner & habitudes ---------- */
export function taskStats(d: AppData, r: Range) {
  const tasks = d.tasks.filter((t) => inRange(t.date, r) && t.status !== "postponed");
  const done = tasks.filter((t) => t.status === "done");
  return { total: tasks.length, done: done.length, rate: tasks.length ? done.length / tasks.length : 0 };
}

export function habitPeriod(d: AppData, r: Range) {
  const active = d.habits.filter((h) => !h.archived);
  let expected = 0, done = 0;
  const per = active.map((h) => { const s = habitStats(h, d.habitLogs, d.profile.restDays, r); expected += s.expected; done += s.done; return { habit: h, stats: s }; });
  const ids = new Set(active.map((h) => h.id));
  const total = d.habitLogs.filter((l) => ids.has(l.habitId) && inRange(l.date, r)).length;
  return { per, expected, done, total, rate: expected ? done / expected : 0 };
}

/* ---------- Calendrier ---------- */
export interface DayInfo {
  seconds: number;
  activities: string[]; // ids triés par temps décroissant
  tasksDone: number;
  habitsDone: number;
  journal: boolean;
  mood: number;
}

export function dayIndex(d: AppData): Map<string, DayInfo> {
  const map = new Map<string, DayInfo>();
  const get = (k: string) => {
    let v = map.get(k);
    if (!v) { v = { seconds: 0, activities: [], tasksDone: 0, habitsDone: 0, journal: false, mood: 0 }; map.set(k, v); }
    return v;
  };
  const per = new Map<string, Map<string, number>>();
  for (const s of d.sessions) {
    get(s.date).seconds += s.seconds;
    const m = per.get(s.date) ?? new Map<string, number>();
    m.set(s.activityId, (m.get(s.activityId) ?? 0) + s.seconds);
    per.set(s.date, m);
  }
  for (const [k, m] of per) get(k).activities = [...m.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
  for (const t of d.tasks) if (t.status === "done") get(t.date).tasksDone++;
  for (const l of d.habitLogs) get(l.date).habitsDone++;
  for (const j of d.journal) { const v = get(j.date); v.journal = true; v.mood = j.mood; }
  return map;
}

/* ---------- Meilleures périodes ---------- */
export function bestPeriods(d: AppData, year: number) {
  const r = rangeFor("year", `${year}-01-01`);
  const sessions = sessionsIn(d, r);
  const byMonth = new Array(12).fill(0);
  const byDay = new Map<string, number>();
  const byWeekday = new Array(7).fill(0);
  for (const s of sessions) {
    byMonth[Number(s.date.slice(5, 7)) - 1] += s.seconds;
    byDay.set(s.date, (byDay.get(s.date) ?? 0) + s.seconds);
    byWeekday[(new Date(s.date + "T12:00").getDay() + 6) % 7] += s.seconds;
  }
  const bestMonthIdx = byMonth.some((x) => x > 0) ? byMonth.indexOf(Math.max(...byMonth)) : -1;
  const bestDay = [...byDay.entries()].sort((a, b) => b[1] - a[1])[0];
  const bestWd = byWeekday.some((x) => x > 0) ? byWeekday.indexOf(Math.max(...byWeekday)) : -1;
  // plus longue série de jours actifs
  let best = 0, run = 0, prev = "";
  for (const day of [...byDay.keys()].sort()) {
    run = prev && addDaysKey(prev, 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
    prev = day;
  }
  return {
    bestMonth: bestMonthIdx >= 0 ? { month: bestMonthIdx, seconds: byMonth[bestMonthIdx] } : null,
    bestDay: bestDay ? { date: bestDay[0], seconds: bestDay[1] } : null,
    bestWeekday: bestWd >= 0 ? { weekday: bestWd + 1, seconds: byWeekday[bestWd] } : null,
    activeDays: byDay.size,
    longestRun: best,
  };
}

/* ---------- Mon année en chiffres ---------- */
export function yearNumbers(d: AppData, year: number) {
  const r = rangeFor("year", toKey(new Date(year, 0, 1)));
  const read = readingStats(d, r);
  const knit = knitStats(d, r);
  const eng = englishStats(d, r);
  return {
    seconds: sumSeconds(sessionsIn(d, r)),
    booksFinished: read.finished.length,
    pages: read.pages,
    knitFinished: knit.finished.length,
    words: eng.words,
    studySessions: d.studyLogs.filter((l) => inRange(l.date, r)).length + sessionsIn(d, r).filter((s) => s.activityId === activityByKind(d, "study")?.id && !s.logId).length,
  };
}

/* ---------- Bilans rédigés (uniquement à partir des données réelles) ---------- */
const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

export function writtenReview(d: AppData, r: Range, label: string) {
  const parts: string[] = [];
  for (const { activity, seconds } of timeByActivity(d, r)) {
    if (seconds >= 60) parts.push(`${fmtDuration(seconds)} ${activityTo(activity)}`);
  }
  const read = readingStats(d, r), eng = englishStats(d, r), knit = knitStats(d, r), study = studyStats(d, r), tasks = taskStats(d, r);
  const facts: string[] = [];
  if (read.finished.length) facts.push(`terminé ${plural(read.finished.length, "livre", "livres")}`);
  if (read.pages) facts.push(`lu ${plural(read.pages, "page", "pages")}`);
  if (eng.words) facts.push(`appris ${plural(eng.words, "nouveau mot anglais", "nouveaux mots anglais")}`);
  if (eng.lessons) facts.push(`étudié ${plural(eng.lessons, "leçon de grammaire", "leçons de grammaire")}`);
  if (eng.texts) facts.push(`rédigé ${plural(eng.texts, "texte en anglais", "textes en anglais")}`);
  if (knit.finished.length) facts.push(`terminé ${plural(knit.finished.length, "projet de tricot", "projets de tricot")}`);
  if (study.logs) facts.push(`fait ${plural(study.logs, "séance de révision", "séances de révision")}`);
  if (study.masteredInRange) facts.push(`maîtrisé ${plural(study.masteredInRange, "chapitre", "chapitres")}`);
  if (tasks.done) facts.push(`coché ${plural(tasks.done, "tâche", "tâches")}`);
  if (!parts.length && !facts.length) return null;
  const start = label.charAt(0).toUpperCase() + label.slice(1);
  let txt = `${start}, `;
  if (parts.length) txt += `tu as consacré ${joinFr(parts)}`;
  if (facts.length) txt += `${parts.length ? ", " : "tu as "}${joinFr(facts)}`;
  return txt + ".";
}

export function activityTo(a: Activity): string {
  return ({ reading: "à la lecture", english: "à l’anglais", knitting: "au tricot", study: "à tes révisions", custom: `à « ${a.name} »` } as Record<ActivityKind, string>)[a.kind];
}

export function joinFr(items: string[]) {
  if (items.length <= 1) return items.join("");
  return items.slice(0, -1).join(", ") + " et " + items[items.length - 1];
}

export { fmtHours, todayKey };
