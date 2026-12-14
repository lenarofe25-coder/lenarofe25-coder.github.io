import type { SQLiteDatabase } from 'expo-sqlite';
import { Platform } from 'react-native';

import { today } from '@/domain/dates';
import type { BuildResult } from '@/domain/engine/programBuilder';
import { review } from '@/domain/engine/spacedRepetition';
import { catalogContent } from '@/domain/catalog/content';
import { EMPTY_CONTENT, type NotionContent } from '@/domain/content/types';
import type { Profile, Program, ProgramNotion, ProgramSource, Rating, ReviewState, SelfLevel, Subject } from '@/domain/types';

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
  source: ProgramSource;
  subject_id: number | null;
};

const toProgram = (r: ProgramRow): Program => ({
  id: r.id,
  title: r.title,
  subjectId: r.subject_id ?? null,
  subjectKey: r.subject_key,
  levelLabel: r.level_label,
  examDate: r.exam_date,
  dailyMinutes: r.daily_minutes,
  daysPerWeek: r.days_per_week,
  createdAt: r.created_at,
  archived: r.archived === 1,
  source: r.source ?? (r.subject_key ? 'catalog' : 'custom'),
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
  /** Matière qui contiendra le cours. */
  subjectId: number | null;
  subjectKey: string | null;
  levelLabel: string;
  examDate: string | null;
  dailyMinutes: number;
  daysPerWeek: number;
  source?: ProgramSource;
  /** Contenu propre à chaque notion (cours importé), indexé par clé de notion. */
  contents?: Record<string, NotionContent>;
  documents?: NewDocument[];
};

export type NewDocument = { fileName: string; kind: string; charCount: number };

async function insertDocuments(txn: SQLiteDatabase, programId: number, docs: NewDocument[]) {
  for (const d of docs) {
    await txn.runAsync(
      'INSERT INTO document (program_id, file_name, kind, char_count, created_at) VALUES (?, ?, ?, ?, ?)',
      programId,
      d.fileName,
      d.kind,
      d.charCount,
      new Date().toISOString(),
    );
  }
}

/** Enregistre un programme et ses notions planifiées en une seule transaction. */
export async function createProgram(db: SQLiteDatabase, input: NewProgram, plan: BuildResult): Promise<number> {
  let programId = 0;
  await transaction(db, async (txn) => {
    const res = await txn.runAsync(
      `INSERT INTO program (title, subject_key, level_label, exam_date, daily_minutes, days_per_week, created_at, source, subject_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      input.title.trim(),
      input.subjectKey,
      input.levelLabel,
      input.examDate,
      input.dailyMinutes,
      input.daysPerWeek,
      new Date().toISOString(),
      input.source ?? (input.subjectKey ? 'catalog' : 'custom'),
      input.subjectId,
    );
    programId = res.lastInsertRowId;
    await insertDocuments(txn, programId, input.documents ?? []);
    for (const item of plan.items) {
      const n = item.notion;
      await txn.runAsync(
        `INSERT INTO program_notion (program_id, notion_key, title, summary, difficulty, minutes, prereqs, position, planned_date, self_level, ease, content)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
        input.contents?.[n.key] ? JSON.stringify(input.contents[n.key]) : null,
      );
    }
  });
  return programId;
}

export async function renameProgram(db: SQLiteDatabase, id: number, title: string): Promise<void> {
  const t = title.trim();
  if (t) await db.runAsync('UPDATE program SET title = ? WHERE id = ?', t, id);
}

export async function setProgramSubject(db: SQLiteDatabase, id: number, subjectId: number): Promise<void> {
  await db.runAsync('UPDATE program SET subject_id = ? WHERE id = ?', subjectId, id);
}

/* ---------- Matières ---------- */

type SubjectRow = { id: number; name: string; created_at: string };
const toSubject = (r: SubjectRow): Subject => ({ id: r.id, name: r.name, createdAt: r.created_at });

export async function listSubjects(db: SQLiteDatabase): Promise<Subject[]> {
  const rows = await db.getAllAsync<SubjectRow>('SELECT * FROM subject ORDER BY name COLLATE NOCASE');
  return rows.map(toSubject);
}

export async function getSubject(db: SQLiteDatabase, id: number): Promise<Subject | null> {
  const r = await db.getFirstAsync<SubjectRow>('SELECT * FROM subject WHERE id = ?', id);
  return r ? toSubject(r) : null;
}

export async function countSubjects(db: SQLiteDatabase): Promise<number> {
  const r = await db.getFirstAsync<{ c: number }>('SELECT COUNT(*) AS c FROM subject');
  return r?.c ?? 0;
}

/** Choix d'une matière : une matière existante, ou une nouvelle à créer avec ce nom. */
export type SubjectChoice = { id: number } | { name: string };

/** Crée la matière si besoin (une matière de même nom, à la casse près, est réutilisée). */
export async function resolveSubject(db: SQLiteDatabase, choice: SubjectChoice): Promise<number> {
  if ('id' in choice) return choice.id;
  const name = choice.name.trim();
  if (!name) throw new Error('Donnez un nom à la matière.');
  const same = await db.getFirstAsync<{ id: number }>('SELECT id FROM subject WHERE name = ? COLLATE NOCASE', name);
  if (same) return same.id;
  const res = await db.runAsync('INSERT INTO subject (name, created_at) VALUES (?, ?)', name, new Date().toISOString());
  return res.lastInsertRowId;
}

export async function renameSubject(db: SQLiteDatabase, id: number, name: string): Promise<void> {
  const n = name.trim();
  if (n) await db.runAsync('UPDATE subject SET name = ? WHERE id = ?', n, id);
}

/** Supprime une matière vide. Une matière qui contient encore des cours est refusée. */
export async function deleteSubject(db: SQLiteDatabase, id: number): Promise<void> {
  const r = await db.getFirstAsync<{ c: number }>('SELECT COUNT(*) AS c FROM program WHERE subject_id = ?', id);
  if ((r?.c ?? 0) > 0) throw new Error('Cette matière contient encore des cours.');
  await db.runAsync('DELETE FROM subject WHERE id = ?', id);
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

/** Origine d'une note : auto-évaluation, quiz de séance, quiz dédié, examen blanc ou exercice. */
export type ReviewKind = 'self' | 'quiz' | 'exam' | 'exercise';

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
  kind: ReviewKind = 'self',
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

/** Jours d'activité (une entrée par révision de notion ou de carte) : alimente la série et le graphique. */
export async function reviewDays(db: SQLiteDatabase, sinceDay?: string): Promise<string[]> {
  const since = sinceDay ?? '0000-00-00';
  const rows = await db.getAllAsync<{ day: string }>(
    'SELECT day FROM review_log WHERE day >= ? UNION ALL SELECT day FROM card_log WHERE day >= ? ORDER BY day',
    since,
    since,
  );
  return rows.map((r) => r.day);
}

export async function ratingCounts(db: SQLiteDatabase): Promise<Record<Rating, number>> {
  const rows = await db.getAllAsync<{ rating: Rating; c: number }>('SELECT rating, COUNT(*) AS c FROM review_log GROUP BY rating');
  const out: Record<Rating, number> = { again: 0, hard: 0, good: 0, easy: 0 };
  for (const r of rows) out[r.rating] = r.c;
  return out;
}

export async function notionHistory(db: SQLiteDatabase, notionId: number) {
  return db.getAllAsync<{ rating: Rating; day: string; kind: ReviewKind }>(
    'SELECT rating, day, kind FROM review_log WHERE program_notion_id = ? ORDER BY created_at DESC LIMIT 20',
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
    await txn.execAsync(
      'DELETE FROM card_log; DELETE FROM card; DELETE FROM assessment; DELETE FROM document; DELETE FROM review_log; DELETE FROM program_notion; DELETE FROM program; DELETE FROM subject; DELETE FROM setting; DELETE FROM profile;',
    );
  });
}

/* ---------- Contenu pédagogique ---------- */

/**
 * Contenu d'une notion : celui stocké avec la notion (cours importé) en priorité,
 * sinon celui du catalogue pour les programmes du catalogue, sinon vide.
 */
export async function getNotionContent(db: SQLiteDatabase, notion: ProgramNotion, program: Program): Promise<NotionContent> {
  const r = await db.getFirstAsync<{ content: string | null }>('SELECT content FROM program_notion WHERE id = ?', notion.id);
  if (r?.content) {
    try {
      return JSON.parse(r.content) as NotionContent;
    } catch {
      // Contenu illisible : on retombe sur le catalogue plutôt que de bloquer l'écran.
    }
  }
  if (program.subjectKey) return catalogContent(program.subjectKey, notion.key) ?? EMPTY_CONTENT;
  return EMPTY_CONTENT;
}

/* ---------- Cartes mémoire ---------- */

export type CardOrigin = 'catalog' | 'import' | 'user';

export type Card = {
  id: number;
  notionId: number;
  key: string;
  origin: CardOrigin;
  front: string;
  back: string;
  state: ReviewState;
};

type CardRow = {
  id: number;
  program_notion_id: number;
  card_key: string;
  origin: CardOrigin;
  front: string;
  back: string;
  reps: number;
  lapses: number;
  fail_streak: number;
  ease: number;
  interval_days: number;
  due_date: string | null;
  last_reviewed_at: string | null;
};

const toCard = (r: CardRow): Card => ({
  id: r.id,
  notionId: r.program_notion_id,
  key: r.card_key,
  origin: r.origin,
  front: r.front,
  back: r.back,
  state: {
    reps: r.reps,
    lapses: r.lapses,
    failStreak: r.fail_streak,
    ease: r.ease,
    intervalDays: r.interval_days,
    dueDate: r.due_date,
    lastReviewedAt: r.last_reviewed_at,
    selfLevel: 'unknown',
  },
});

/**
 * Crée les cartes issues du contenu (catalogue ou import) qui n'existent pas encore pour cette notion,
 * et met à jour leur texte si le contenu a évolué. L'historique de mémorisation est conservé.
 */
export async function syncCards(db: SQLiteDatabase, notion: ProgramNotion, content: NotionContent): Promise<Card[]> {
  const origin: CardOrigin = content.source === 'import' ? 'import' : 'catalog';
  const prefix = origin === 'import' ? 'imp' : 'cat';
  if (content.cards.length) {
    await transaction(db, async (txn) => {
      const now = new Date().toISOString();
      for (let i = 0; i < content.cards.length; i += 1) {
        const c = content.cards[i];
        await txn.runAsync(
          `INSERT INTO card (program_notion_id, card_key, origin, front, back, created_at) VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT(program_notion_id, card_key) DO UPDATE SET front = excluded.front, back = excluded.back`,
          notion.id,
          `${prefix}:${i}`,
          origin,
          c.front,
          c.back,
          now,
        );
      }
    });
  }
  return listCards(db, notion.id);
}

export async function listCards(db: SQLiteDatabase, notionId: number): Promise<Card[]> {
  const rows = await db.getAllAsync<CardRow>(
    'SELECT * FROM card WHERE program_notion_id = ? AND suspended = 0 ORDER BY origin = \'user\', id',
    notionId,
  );
  return rows.map(toCard);
}

/**
 * Cartes du jour : celles dont la révision est due, puis les cartes jamais vues des notions
 * déjà étudiées (une notion ouvre ses cartes une fois qu'on l'a travaillée).
 */
const STUDY_CARDS_WHERE = `p.archived = 0 AND c.suspended = 0 AND (
    (c.due_date IS NOT NULL AND c.due_date <= ?) OR (c.due_date IS NULL AND n.last_reviewed_at IS NOT NULL)
  )`;

export async function listDueCards(db: SQLiteDatabase, day: string, programId?: number, limit = 40): Promise<Card[]> {
  const rows = await db.getAllAsync<CardRow>(
    `SELECT c.* FROM card c
       JOIN program_notion n ON n.id = c.program_notion_id
       JOIN program p ON p.id = n.program_id
     WHERE ${STUDY_CARDS_WHERE} ${programId ? 'AND p.id = ?' : ''}
     ORDER BY c.due_date IS NULL, c.due_date, n.program_id, n.position, c.id
     LIMIT ?`,
    ...(programId ? [day, programId, limit] : [day, limit]),
  );
  return rows.map(toCard);
}

export async function countDueCards(db: SQLiteDatabase, day: string): Promise<number> {
  const r = await db.getFirstAsync<{ c: number }>(
    `SELECT COUNT(*) AS c FROM card c
       JOIN program_notion n ON n.id = c.program_notion_id
       JOIN program p ON p.id = n.program_id
     WHERE ${STUDY_CARDS_WHERE}`,
    day,
  );
  return r?.c ?? 0;
}

/** Crée les cartes du contenu de chaque notion d'un programme (après une création ou un import). */
export async function syncProgramCards(db: SQLiteDatabase, program: Program): Promise<void> {
  for (const notion of await listNotions(db, program.id)) await syncCards(db, notion, await getNotionContent(db, notion, program));
}

export async function addUserCard(db: SQLiteDatabase, notionId: number, front: string, back: string): Promise<void> {
  const key = `user:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  await db.runAsync(
    'INSERT INTO card (program_notion_id, card_key, origin, front, back, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    notionId,
    key,
    'user',
    front.trim(),
    back.trim(),
    new Date().toISOString(),
  );
}

export async function updateUserCard(db: SQLiteDatabase, cardId: number, front: string, back: string): Promise<void> {
  await db.runAsync("UPDATE card SET front = ?, back = ? WHERE id = ? AND origin = 'user'", front.trim(), back.trim(), cardId);
}

/** Supprime une carte personnelle ; une carte du contenu est seulement masquée (elle reviendrait sinon à la synchronisation). */
export async function removeCard(db: SQLiteDatabase, card: Card): Promise<void> {
  if (card.origin === 'user') await db.runAsync('DELETE FROM card WHERE id = ?', card.id);
  else await db.runAsync('UPDATE card SET suspended = 1 WHERE id = ?', card.id);
}

export async function reviewCard(db: SQLiteDatabase, card: Card, rating: Rating): Promise<ReviewState> {
  const now = new Date();
  const day = today(now);
  const next = review(card.state, rating, day, now.toISOString());
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE card SET reps = ?, lapses = ?, fail_streak = ?, ease = ?, interval_days = ?, due_date = ?, last_reviewed_at = ? WHERE id = ?`,
      next.reps,
      next.lapses,
      next.failStreak,
      next.ease,
      next.intervalDays,
      next.dueDate,
      next.lastReviewedAt,
      card.id,
    );
    await db.runAsync('INSERT INTO card_log (card_id, rating, day, created_at) VALUES (?, ?, ?, ?)', card.id, rating, day, now.toISOString());
  });
  return next;
}

/* ---------- Quiz et examens blancs ---------- */

export type AssessmentKind = 'quiz' | 'exam';

export type Assessment = {
  id: number;
  programId: number | null;
  notionId: number | null;
  kind: AssessmentKind;
  score: number;
  total: number;
  durationS: number;
  day: string;
  createdAt: string;
};

export async function saveAssessment(
  db: SQLiteDatabase,
  a: { programId: number | null; notionId: number | null; kind: AssessmentKind; score: number; total: number; durationS: number; detail: unknown },
): Promise<void> {
  const now = new Date();
  await db.runAsync(
    `INSERT INTO assessment (program_id, program_notion_id, kind, score, total, duration_s, detail, day, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    a.programId,
    a.notionId,
    a.kind,
    a.score,
    a.total,
    Math.round(a.durationS),
    JSON.stringify(a.detail),
    today(now),
    now.toISOString(),
  );
}

export async function listAssessments(db: SQLiteDatabase, opts: { programId?: number; kind?: AssessmentKind; limit?: number } = {}): Promise<Assessment[]> {
  const where: string[] = [];
  const args: (string | number)[] = [];
  if (opts.programId) {
    where.push('program_id = ?');
    args.push(opts.programId);
  }
  if (opts.kind) {
    where.push('kind = ?');
    args.push(opts.kind);
  }
  const rows = await db.getAllAsync<{
    id: number;
    program_id: number | null;
    program_notion_id: number | null;
    kind: AssessmentKind;
    score: number;
    total: number;
    duration_s: number;
    day: string;
    created_at: string;
  }>(
    `SELECT * FROM assessment ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY created_at DESC LIMIT ?`,
    ...args,
    opts.limit ?? 20,
  );
  return rows.map((r) => ({
    id: r.id,
    programId: r.program_id,
    notionId: r.program_notion_id,
    kind: r.kind,
    score: r.score,
    total: r.total,
    durationS: r.duration_s,
    day: r.day,
    createdAt: r.created_at,
  }));
}

/** Contenu de toutes les notions d'un programme (pour composer un examen blanc). */
export async function programContents(db: SQLiteDatabase, program: Program): Promise<{ notion: ProgramNotion; content: NotionContent }[]> {
  const notions = await listNotions(db, program.id);
  const out: { notion: ProgramNotion; content: NotionContent }[] = [];
  for (const notion of notions) out.push({ notion, content: await getNotionContent(db, notion, program) });
  return out;
}

export type ProgramDocument = { file_name: string; kind: string; char_count: number; created_at: string };

export async function listDocuments(db: SQLiteDatabase, programId: number): Promise<ProgramDocument[]> {
  return db.getAllAsync<ProgramDocument>(
    'SELECT file_name, kind, char_count, created_at FROM document WHERE program_id = ? ORDER BY id',
    programId,
  );
}

export type AppendedNotion = { key: string; title: string; summary: string; minutes: number; content: NotionContent };

/**
 * Ajoute des notions importées à la fin d'un programme existant (nouveaux documents d'un même cours).
 * Les clés sont renumérotées pour rester uniques ; dans un cours importé, la première nouvelle notion
 * a la dernière notion existante pour prérequis, et chaque suivante la précédente.
 * Les dates sont à recalculer ensuite (replanRemaining), comme pour une replanification.
 */
export async function appendImportedNotions(
  db: SQLiteDatabase,
  programId: number,
  notions: AppendedNotion[],
  documents: NewDocument[],
): Promise<number> {
  let added = 0;
  await transaction(db, async (txn) => {
    const program = await txn.getFirstAsync<{ source: string }>('SELECT source FROM program WHERE id = ?', programId);
    if (!program) throw new Error('Programme introuvable.');
    const existing = await txn.getAllAsync<{ notion_key: string; position: number }>(
      'SELECT notion_key, position FROM program_notion WHERE program_id = ? ORDER BY position',
      programId,
    );
    const used = new Set(existing.map((e) => e.notion_key));
    let next = 1 + Math.max(0, ...existing.map((e) => Number(/^imp(\d+)$/.exec(e.notion_key)?.[1] ?? 0)));
    let position = 1 + Math.max(-1, ...existing.map((e) => e.position));
    let previous: string | null = program.source === 'import' ? (existing.at(-1)?.notion_key ?? null) : null;
    for (const n of notions) {
      while (used.has(`imp${next}`)) next++;
      const key = `imp${next++}`;
      used.add(key);
      await txn.runAsync(
        `INSERT INTO program_notion (program_id, notion_key, title, summary, difficulty, minutes, prereqs, position, planned_date, self_level, ease, content)
         VALUES (?, ?, ?, ?, 2, ?, ?, ?, NULL, 'unknown', 2.5, ?)`,
        programId,
        key,
        n.title,
        n.summary,
        n.minutes,
        JSON.stringify(previous ? [previous] : []),
        position++,
        JSON.stringify(n.content),
      );
      previous = key;
      added++;
    }
    await insertDocuments(txn, programId, documents);
  });
  return added;
}
