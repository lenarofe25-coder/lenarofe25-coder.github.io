import Dexie, { type EntityTable } from "dexie";
import type {
  Activity, ActiveTimer, Assessment, Book, Chapter, GeneratedDay, GrammarLesson, Habit, HabitLog,
  JournalEntry, KnitLog, KnitProject, ListeningLog, Media, Profile, ReadingLog, ScheduleEntry,
  SpeakingLog, StudyItem, StudyLog, Subject, Task, TimeSession, Word, WritingLog,
} from "./types";

/**
 * Base locale IndexedDB (persistante, fonctionne hors ligne, gère les images en Blob).
 * Pour une future synchronisation : chaque table a un id UUID et un updatedAt.
 */
export class YearDB extends Dexie {
  profile!: EntityTable<Profile, "id">;
  activities!: EntityTable<Activity, "id">;
  schedule!: EntityTable<ScheduleEntry, "id">;
  tasks!: EntityTable<Task, "id">;
  generatedDays!: EntityTable<GeneratedDay, "date">;
  sessions!: EntityTable<TimeSession, "id">;
  timer!: EntityTable<ActiveTimer, "id">;
  habits!: EntityTable<Habit, "id">;
  habitLogs!: EntityTable<HabitLog, "id">;
  books!: EntityTable<Book, "id">;
  readingLogs!: EntityTable<ReadingLog, "id">;
  words!: EntityTable<Word, "id">;
  grammar!: EntityTable<GrammarLesson, "id">;
  listening!: EntityTable<ListeningLog, "id">;
  speaking!: EntityTable<SpeakingLog, "id">;
  writing!: EntityTable<WritingLog, "id">;
  assessments!: EntityTable<Assessment, "id">;
  knitProjects!: EntityTable<KnitProject, "id">;
  knitLogs!: EntityTable<KnitLog, "id">;
  subjects!: EntityTable<Subject, "id">;
  chapters!: EntityTable<Chapter, "id">;
  studyItems!: EntityTable<StudyItem, "id">;
  studyLogs!: EntityTable<StudyLog, "id">;
  journal!: EntityTable<JournalEntry, "id">;
  media!: EntityTable<Media, "id">;

  constructor() {
    super("my-year-2027");
    this.version(1).stores({
      profile: "id",
      activities: "id, kind, order",
      schedule: "id, weekday, activityId",
      tasks: "id, date, activityId, status, templateId, [date+templateId]",
      generatedDays: "date",
      sessions: "id, date, activityId, taskId, logId, [refType+refId]",
      timer: "id",
      habits: "id, order",
      habitLogs: "id, habitId, date, [habitId+date]",
      books: "id, status, endDate",
      readingLogs: "id, bookId, date",
      words: "id, date, status, srs.due",
      grammar: "id, date",
      listening: "id, date",
      speaking: "id, date",
      writing: "id, date",
      assessments: "id, date",
      knitProjects: "id, status, endDate",
      knitLogs: "id, projectId, date",
      subjects: "id, order",
      chapters: "id, subjectId, status, nextReview",
      studyItems: "id, subjectId, chapterId, date, kind",
      studyLogs: "id, date, subjectId, chapterId",
      journal: "id, &date",
      media: "id",
    });
  }
}

export const db = new YearDB();

/** Tables exportées dans la sauvegarde JSON (toutes sauf le minuteur en cours). */
export const DATA_TABLES = [
  "profile", "activities", "schedule", "tasks", "generatedDays", "sessions", "habits", "habitLogs",
  "books", "readingLogs", "words", "grammar", "listening", "speaking", "writing", "assessments",
  "knitProjects", "knitLogs", "subjects", "chapters", "studyItems", "studyLogs", "journal",
] as const;
export type DataTable = (typeof DATA_TABLES)[number];

export function uid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return "id-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

export function nowISO(): string {
  return new Date().toISOString();
}

/** Crée un enregistrement avec id et horodatages. */
export function stamp<T extends object>(data: T): T & { id: string; createdAt: string; updatedAt: string } {
  const n = nowISO();
  const given = (data as { id?: unknown }).id;
  return { ...data, id: typeof given === "string" && given ? given : uid(), createdAt: n, updatedAt: n };
}

export function touch<T extends object>(data: T): T & { updatedAt: string } {
  return { ...data, updatedAt: nowISO() };
}
