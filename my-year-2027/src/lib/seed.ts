import { db, stamp, nowISO } from "./db";
import { todayKey } from "./dates";
import type { Activity, Habit, Profile, ScheduleEntry, Subject, Chapter } from "./types";

export const ACTIVITY_IDS = {
  reading: "act-reading",
  english: "act-english",
  knitting: "act-knitting",
  study: "act-study",
} as const;

export const DEFAULT_ACTIVITIES: Omit<Activity, "createdAt" | "updatedAt">[] = [
  { id: ACTIVITY_IDS.reading, name: "Lecture", kind: "reading", color: "#DCAEBB", icon: "reading", order: 0, archived: false },
  { id: ACTIVITY_IDS.english, name: "My English Journey", kind: "english", color: "#C7B7D8", icon: "english", order: 1, archived: false },
  { id: ACTIVITY_IDS.knitting, name: "My Knitting Studio", kind: "knitting", color: "#A9B9A1", icon: "knitting", order: 2, archived: false },
  { id: ACTIVITY_IDS.study, name: "BTS SIO Study", kind: "study", color: "#E2C9A4", icon: "study", order: 3, archived: false },
];

/** Planning type : lun/mer/ven anglais + lecture, mar/jeu révisions BTS + tricot, week-end repos. */
const WEEK: [number, keyof typeof ACTIVITY_IDS, string, string, number][] = [
  [1, "english", "Anglais", "18:30", 45], [1, "reading", "Lecture", "21:00", 30],
  [2, "study", "Révisions BTS", "18:30", 60], [2, "knitting", "Tricot", "21:00", 45],
  [3, "english", "Anglais", "18:30", 45], [3, "reading", "Lecture", "21:00", 30],
  [4, "study", "Révisions BTS", "18:30", 60], [4, "knitting", "Tricot", "21:00", 45],
  [5, "english", "Anglais", "18:30", 45], [5, "reading", "Lecture", "21:00", 30],
];

const SUBJECTS: [string, string][] = [
  ["CEJM", "#DCAEBB"], ["Culture générale", "#C7B7D8"], ["Anglais", "#B9C9E0"], ["Mathématiques", "#A9B9A1"],
  ["Bloc 1", "#E2C9A4"], ["Bloc 2", "#D7B4A6"], ["Ateliers de professionnalisation", "#BFC9B0"],
];

/** Compétences officielles du référentiel BTS SIO (blocs 1 et 2, option SISR). */
const CHAPTERS: Record<string, string[]> = {
  "Bloc 1": [
    "Gérer le patrimoine informatique",
    "Répondre aux incidents et aux demandes d’assistance",
    "Développer la présence en ligne de l’organisation",
    "Travailler en mode projet",
    "Mettre à disposition des utilisateurs un service informatique",
    "Organiser son développement professionnel",
  ],
  "Bloc 2": [
    "Concevoir une solution d’infrastructure réseau",
    "Installer, tester et déployer une solution d’infrastructure réseau",
    "Exploiter, dépanner et superviser une solution d’infrastructure réseau",
  ],
};

export const DEFAULT_GOALS = { books: 24, pages: 6000, words: 1000, hours: 300, knitProjects: 6, studyHours: 150, chapters: 30 };

export function defaultProfile(): Profile {
  return {
    id: "me", firstName: "", year: 2027, goals: { ...DEFAULT_GOALS }, restDays: [6, 7], ambience: "poudre",
    reduceMotion: false, notifications: false, weeklyGoalMinutes: 360, onboarded: false, startDate: todayKey(), updatedAt: nowISO(),
  };
}

export function defaultSchedule(): ScheduleEntry[] {
  return WEEK.map(([weekday, kind, title, startTime, duration], i) =>
    stamp({ weekday, activityId: ACTIVITY_IDS[kind], title, startTime, duration, order: i }));
}

export function defaultHabits(): Habit[] {
  const h = (name: string, goal: string, days: number[], kind: keyof typeof ACTIVITY_IDS, color: string, duration: number | undefined, order: number) =>
    stamp<Omit<Habit, "id" | "createdAt" | "updatedAt">>({
      name, goal, frequency: { type: "weekdays", days }, color, activityId: ACTIVITY_IDS[kind], duration, archived: false, order,
    }) as Habit;
  return [
    h("Lire 20 minutes", "20 minutes de lecture", [1, 3, 5], "reading", "#DCAEBB", 20, 0),
    h("Apprendre 5 mots anglais", "5 nouveaux mots", [1, 3, 5], "english", "#C7B7D8", undefined, 1),
    h("Faire une séance de révision", "1 séance BTS", [2, 4], "study", "#E2C9A4", 60, 2),
    h("Avancer sur un projet de tricot", "Quelques rangs", [2, 4], "knitting", "#A9B9A1", 30, 3),
  ];
}

export function defaultSubjects(): { subjects: Subject[]; chapters: Chapter[] } {
  const subjects: Subject[] = SUBJECTS.map(([name, color], order) => stamp({ name, color, order }));
  const chapters: Chapter[] = [];
  for (const s of subjects) {
    (CHAPTERS[s.name] ?? []).forEach((title, order) =>
      chapters.push(stamp({ subjectId: s.id, title, status: "tolearn", course: "", sheet: "", order, srsBox: 0 })));
  }
  return { subjects, chapters };
}

/** Initialise la base au tout premier lancement (une seule fois). */
export async function ensureSeed(): Promise<void> {
  await db.transaction("rw", [db.profile, db.activities, db.schedule, db.habits, db.subjects, db.chapters], async () => {
    if (await db.profile.get("me")) {
      const r = await db.activities.get(ACTIVITY_IDS.reading);
      if (r && r.name === "Reading Journal") await db.activities.put({ ...r, name: "Lecture", updatedAt: nowISO() });
      return;
    }
    const n = nowISO();
    await db.profile.put(defaultProfile());
    await db.activities.bulkPut(DEFAULT_ACTIVITIES.map((a) => ({ ...a, createdAt: n, updatedAt: n })));
    await db.schedule.bulkPut(defaultSchedule());
    await db.habits.bulkPut(defaultHabits());
    const { subjects, chapters } = defaultSubjects();
    await db.subjects.bulkPut(subjects);
    await db.chapters.bulkPut(chapters);
  });
}
