import type { SQLiteDatabase } from 'expo-sqlite';
import { Platform } from 'react-native';

import { today } from '@/domain/dates';
import type { BuildResult } from '@/domain/engine/programBuilder';
import { review } from '@/domain/engine/spacedRepetition';
import type { Profile, Program, ProgramNotion, Rating, ReviewState, SelfLevel } from '@/domain/types';

/**
 * Transaction : exclusive sur iOS/Android (aucune autre requête ne s'intercale),
 * simple sur le web où la version WebAssembly ne propose pas le mode exclusif.
 */
async function transaction(db: SQLiteDatabase, task: (txn: SQLiteDatabase) => Promise<void>): Promise<void> {
  if (Platform.OS === 'web') return db.withTransactionAsync(() => task(db));
  return db.withExclusiveTransactionAsync((txn) => task(txn));
}

/* ---------- Profil ---------- */

type ProfileRow = {
  first_name: string;
  stage: Profile['stage'];
  grade: string;
  institution: string;
  track: string;
  goals: string;
  difficulties: string;
  daily_minutes: number;
  days_per_week: number;
  created_at: string;
};

export async function getProfile(db: SQLiteDatabase): Promise<Profile | null> {
  const r = await db.getFirstAsync<ProfileRow>('SELECT * FROM profile WHERE id = 1');
  if (!r) return null;
  return {
    firstName: r.first_name,
    stage: r.stage,
    grade: r.grade,
    institution: r.institution,
    track: r.track,
    goals: JSON.parse(r.goals),
    difficulties: JSON.parse(r.difficulties),
    dailyMinutes: r.daily_minutes,
    daysPerWeek: r.days_per_week,
    createdAt: r.created_at,
  };
}

export async function saveProfile(db: SQLiteDatabase, p: Profile): Promise<void> {
  await db.runAsync(
    `INSERT INTO profile (id, first_name, stage, grade, institution, track, goals, difficulties, daily_minutes, days_per_week, created_at)
     VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET first_name = excluded.first_name, stage = excluded.stage, grade = excluded.grade,
       institution = excluded.institution, track = excluded.track, goals = excluded.goals,
       difficulties = excluded.difficulties, daily_minutes = excluded.daily_minutes, days_per_week = excluded.days_per_week`,
    p.firstName.trim(),
    p.stage,
    p.grade,
    p.institution.trim(),
    p.track.trim(),
    JSON.stringify(p.goals),
    JSON.stringify(p.difficulties),
    p.dailyMinutes,
    p.daysPerWeek,
    p.createdAt,
  );
}

/* ---------- Programmes ---------- */

type ProgramRow = {
  id: number;
  title: string;
  subject_key: string | null;
  level_label: string;
  exam_date: string | null;
  daily_minutes: number;
  days_per_week: number;
  created_at: string;
  archived: number;
};

const toProgram = (r: ProgramRow): Program => ({
  id: r.id,
  title: r.title,
  subjectKey: r.subject_key,
  levelLabel: r.level_label,
  examDate: r.exam_date,
  dailyMinutes: r.daily_minutes,
  daysPerWeek: r.days_per_week,
  createdAt: r.created_at,
  archived: r.archived === 1,
});

type NotionRow = {
  id: number;
  program_id: number;
  notion_key: string;
  title: string;
  summary: string;
  difficulty: number;
  minutes: number;
  prereqs: string;
  position: number;
  planned_date: string | null;
  self_level: SelfLevel;
  reps: number;
  lapses: number;
  fail_streak: number;
  ease: number;
  interval_days: number;
  due_date: string | null;
  last_reviewed_at: string | null;
};

const toNotion = (r: NotionRow): ProgramNotion => ({
  id: r.id,
  programId: r.program_id,
  key: r.notion_key,
  title: r.title,
  summary: r.summary,
  difficulty: Math.min(3, Math.max(1, r.difficulty)) as 1 | 2 | 3,
  minutes: r.minutes,
  prereqs: JSON.parse(r.prereqs),
  position: r.position,
  plannedDate: r.planned_date,
  state: {
    reps: r.reps,
    lapses: r.lapses,
    failStreak: r.fail_streak,
    ease: r.ease,
    intervalDays: r.interval_days,
    dueDate: r.due_date,
    lastReviewedAt: r.last_reviewed_at,
    selfLevel: r.self_level,
  },
});

export async function listPrograms(db: SQLiteDatabase, includeArchived = false): Promise<Program[]> {
  const rows = await db.getAllAsync<ProgramRow>(
    `SELECT * FROM program ${includeArchived ? '' : 'WHERE archived = 0'} ORDER BY archived, created_at DESC`,
  );
  return rows.map(toProgram);
}

export async function countActivePrograms(db: SQLiteDatabase): Promise<number> {
  const r = await db.getFirstAsync<{ c: number }>('SELECT COUNT(*) AS c FROM program WHERE archived = 0');
  return r?.c ?? 0;
}

export async function getProgram(db: SQLiteDatabase, id: number): Promise<Program | null> {
  const r = await db.getFirstAsync<ProgramRow>('SELECT * FROM program WHERE id = ?', id);
  return r ? toProgram(r) : null;
}

export async function listNotions(db: SQLiteDatabase, programId: number): Promise<ProgramNotion[]> {
  const rows = await db.getAllAsync<NotionRow>('SELECT * FROM program_notion WHERE program_id = ? ORDER BY position', programId);
  return rows.map(toNotion);
}

export async function listAllNotions(db: SQLiteDatabase): Promise<ProgramNotion[]> {
  const rows = await db.getAllAsync<NotionRow>(
    `SELECT n.* FROM program_notion n JOIN program p ON p.id = n.program_id WHERE p.archived = 0 ORDER BY n.program_id, n.position`,
  );
  return rows.map(toNotion);
}

export async function listAllNotionsIncludingArchived(db: SQLiteDatabase): Promise<ProgramNotion[]> {
  const rows = await db.getAllAsync<NotionRow>('SELECT * FROM program_notion ORDER BY program_id, position');
  return rows.map(toNotion);
}

export async function getNotion(db: SQLiteDatabase, id: number): Promise<ProgramNotion | null> {
  const r = await db.getFirstAsync<NotionRow>('SELECT * FROM program_notion WHERE id = ?', id);
  return r ? toNotion(r) : null;
}

export type NewProgram = {
  title: string;
  subjectKey: string | null;
  levelLabel: string;
  examDate: string | null;
  dailyMinutes: number;
  daysPerWeek: number;
};

/** Enregistre un programme et ses notions planifiées en une seule transaction. */
export async function createProgram(db: SQLiteDatabase, input: NewProgram, plan: BuildResult): Promise<number> {
  let programId = 0;
  await transaction(db, async (txn) => {
    const res = await txn.runAsync(
      `INSERT INTO program (title, subject_key, level_label, exam_date, daily_minutes, days_per_week, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      input.title.trim(),
      input.subjectKey,
      input.levelLabel,
      input.examDate,
      input.dailyMinutes,
      input.daysPerWeek,
      new Date().toISOString(),
    );
    programId = res.lastInsertRowId;
    for (const item of plan.items) {
      const n = item.notion;
      await txn.runAsync(
        `INSERT INTO program_notion (program_id, notion_key, title, summary, difficulty, minutes, prereqs, position, planned_date, self_level, ease)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        programId,
        n.key,
        n.title,
        n.summary,
        n.difficulty,
        n.minutes,
        JSON.stringify(n.prereqs),
        item.position,
        item.plannedDate,
        item.selfLevel,
        item.selfLevel === 'known' ? 2.6 : item.selfLevel === 'fragile' ? 2.3 : 2.5,
      );
    }
  });
  return programId;
}

export async function setProgramArchived(db: SQLiteDatabase, id: number, archived: boolean): Promise<void> {
  await db.runAsync('UPDATE program SET archived = ? WHERE id = ?', archived ? 1 : 0, id);
}

export async function deleteProgram(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM program WHERE id = ?', id);
}

/** Replanifie les notions non commencées à partir d'un nouveau calcul (dates seulement). */
export async function updatePlannedDates(db: SQLiteDatabase, dates: { id: number; plannedDate: string }[]): Promise<void> {
  await transaction(db, async (txn) => {
    for (const d of dates) await txn.runAsync('UPDATE program_notion SET planned_date = ? WHERE id = ?', d.plannedDate, d.id);
  });
}

/* ---------- Révisions ---------- */

async function writeState(db: SQLiteDatabase, id: number, s: ReviewState) {
  await db.runAsync(
    `UPDATE program_notion SET reps = ?, lapses = ?, fail_streak = ?, ease = ?, interval_days = ?, due_date = ?, last_reviewed_at = ?
     WHERE id = ?`,
    s.reps,
    s.lapses,
    s.failStreak,
    s.ease,
    s.intervalDays,
    s.dueDate,
    s.lastReviewedAt,
    id,
  );
}

/** Applique une note à une notion : met à jour l'état de mémorisation et journalise la révision. */
export async function recordReview(
  db: SQLiteDatabase,
  notion: ProgramNotion,
  rating: Rating,
  kind: 'self' | 'quiz' | 'flashcard' = 'self',
): Promise<ReviewState> {
  const now = new Date();
  const day = today(now);
  const next = review(notion.state, rating, day, now.toISOString());
  await db.withTransactionAsync(async () => {
    await writeState(db, notion.id, next);
    await db.runAsync(
      'INSERT INTO review_log (program_notion_id, rating, kind, day, created_at) VALUES (?, ?, ?, ?, ?)',
      notion.id,
      rating,
      kind,
      day,
      now.toISOString(),
    );
  });
  return next;
}

export async function reviewDays(db: SQLiteDatabase, sinceDay?: string): Promise<string[]> {
  const rows = sinceDay
    ? await db.getAllAsync<{ day: string }>('SELECT day FROM review_log WHERE day >= ? ORDER BY day', sinceDay)
    : await db.getAllAsync<{ day: string }>('SELECT day FROM review_log ORDER BY day');
  return rows.map((r) => r.day);
}

export async function ratingCounts(db: SQLiteDatabase): Promise<Record<Rating, number>> {
  const rows = await db.getAllAsync<{ rating: Rating; c: number }>('SELECT rating, COUNT(*) AS c FROM review_log GROUP BY rating');
  const out: Record<Rating, number> = { again: 0, hard: 0, good: 0, easy: 0 };
  for (const r of rows) out[r.rating] = r.c;
  return out;
}

export async function notionHistory(db: SQLiteDatabase, notionId: number) {
  return db.getAllAsync<{ rating: Rating; day: string }>(
    'SELECT rating, day FROM review_log WHERE program_notion_id = ? ORDER BY created_at DESC LIMIT 20',
    notionId,
  );
}

/* ---------- Réglages et réinitialisation ---------- */

export async function getSetting(db: SQLiteDatabase, key: string): Promise<string | null> {
  const r = await db.getFirstAsync<{ value: string }>('SELECT value FROM setting WHERE key = ?', key);
  return r?.value ?? null;
}

export async function setSetting(db: SQLiteDatabase, key: string, value: string): Promise<void> {
  await db.runAsync(
    'INSERT INTO setting (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    key,
    value,
  );
}

export async function eraseAllData(db: SQLiteDatabase): Promise<void> {
  await transaction(db, async (txn) => {
    await txn.execAsync('DELETE FROM review_log; DELETE FROM program_notion; DELETE FROM program; DELETE FROM setting; DELETE FROM profile;');
  });
}
