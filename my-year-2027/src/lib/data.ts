"use client";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "./db";
import type {
  Activity, Assessment, Book, Chapter, GrammarLesson, Habit, HabitLog, JournalEntry, KnitLog, KnitProject,
  ListeningLog, Profile, ReadingLog, ScheduleEntry, SpeakingLog, StudyItem, StudyLog, Subject, Task, TimeSession, Word, WritingLog,
} from "./types";

export interface AppData {
  profile: Profile;
  activities: Activity[];
  schedule: ScheduleEntry[];
  tasks: Task[];
  sessions: TimeSession[];
  habits: Habit[];
  habitLogs: HabitLog[];
  books: Book[];
  readingLogs: ReadingLog[];
  words: Word[];
  grammar: GrammarLesson[];
  listening: ListeningLog[];
  speaking: SpeakingLog[];
  writing: WritingLog[];
  assessments: Assessment[];
  knitProjects: KnitProject[];
  knitLogs: KnitLog[];
  subjects: Subject[];
  chapters: Chapter[];
  studyItems: StudyItem[];
  studyLogs: StudyLog[];
  journal: JournalEntry[];
}

/** Toutes les données (hors médias), rechargées automatiquement à chaque modification. */
export function useAppData(): AppData | undefined {
  return useLiveQuery(async () => {
    const profile = await db.profile.get("me");
    if (!profile) return undefined;
    const [activities, schedule, tasks, sessions, habits, habitLogs, books, readingLogs, words, grammar, listening, speaking, writing,
      assessments, knitProjects, knitLogs, subjects, chapters, studyItems, studyLogs, journal] = await Promise.all([
      db.activities.orderBy("order").toArray(), db.schedule.toArray(), db.tasks.toArray(), db.sessions.toArray(),
      db.habits.orderBy("order").toArray(), db.habitLogs.toArray(), db.books.toArray(), db.readingLogs.toArray(),
      db.words.toArray(), db.grammar.toArray(), db.listening.toArray(), db.speaking.toArray(), db.writing.toArray(),
      db.assessments.toArray(), db.knitProjects.toArray(), db.knitLogs.toArray(), db.subjects.orderBy("order").toArray(),
      db.chapters.toArray(), db.studyItems.toArray(), db.studyLogs.toArray(), db.journal.toArray(),
    ]);
    return {
      profile, activities, schedule, tasks, sessions, habits, habitLogs, books, readingLogs, words, grammar, listening, speaking, writing,
      assessments, knitProjects, knitLogs, subjects, chapters, studyItems, studyLogs, journal,
    };
  }, []);
}

export const useProfile = () => useLiveQuery(() => db.profile.get("me"), []);
export const useTimer = () => useLiveQuery(() => db.timer.get("active"), []);

export async function updateProfile(patch: Partial<Profile>) {
  const p = await db.profile.get("me");
  if (p) await db.profile.put({ ...p, ...patch, updatedAt: new Date().toISOString() });
}
