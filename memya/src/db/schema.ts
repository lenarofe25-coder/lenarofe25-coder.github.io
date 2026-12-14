import type { SQLiteDatabase } from 'expo-sqlite';
import { Platform } from 'react-native';

/**
 * Migrations successives, appliquées une seule fois chacune grâce à PRAGMA user_version.
 * Ne jamais modifier une migration publiée : en ajouter une nouvelle.
 */
const MIGRATIONS: string[] = [
  `
  CREATE TABLE profile (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    first_name TEXT NOT NULL,
    stage TEXT NOT NULL,
    grade TEXT NOT NULL,
    institution TEXT NOT NULL DEFAULT '',
    track TEXT NOT NULL DEFAULT '',
    goals TEXT NOT NULL DEFAULT '[]',
    difficulties TEXT NOT NULL DEFAULT '[]',
    daily_minutes INTEGER NOT NULL,
    days_per_week INTEGER NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE program (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    subject_key TEXT,
    level_label TEXT NOT NULL DEFAULT '',
    exam_date TEXT,
    daily_minutes INTEGER NOT NULL,
    days_per_week INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    archived INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE program_notion (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    program_id INTEGER NOT NULL REFERENCES program(id) ON DELETE CASCADE,
    notion_key TEXT NOT NULL,
    title TEXT NOT NULL,
    summary TEXT NOT NULL DEFAULT '',
    difficulty INTEGER NOT NULL DEFAULT 2,
    minutes INTEGER NOT NULL,
    prereqs TEXT NOT NULL DEFAULT '[]',
    position INTEGER NOT NULL,
    planned_date TEXT,
    self_level TEXT NOT NULL DEFAULT 'unknown',
    reps INTEGER NOT NULL DEFAULT 0,
    lapses INTEGER NOT NULL DEFAULT 0,
    fail_streak INTEGER NOT NULL DEFAULT 0,
    ease REAL NOT NULL DEFAULT 2.5,
    interval_days INTEGER NOT NULL DEFAULT 0,
    due_date TEXT,
    last_reviewed_at TEXT,
    UNIQUE (program_id, notion_key)
  );
  CREATE INDEX idx_notion_program ON program_notion(program_id, position);
  CREATE INDEX idx_notion_due ON program_notion(due_date);

  CREATE TABLE review_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    program_notion_id INTEGER NOT NULL REFERENCES program_notion(id) ON DELETE CASCADE,
    rating TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'self',
    day TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX idx_log_day ON review_log(day);

  CREATE TABLE setting (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
  `,
  // v2 : contenu pédagogique, cartes mémoire, quiz / examens, cours importés.
  `
  ALTER TABLE program_notion ADD COLUMN content TEXT;
  ALTER TABLE program ADD COLUMN source TEXT NOT NULL DEFAULT 'catalog';

  CREATE TABLE card (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    program_notion_id INTEGER NOT NULL REFERENCES program_notion(id) ON DELETE CASCADE,
    card_key TEXT NOT NULL,
    origin TEXT NOT NULL,
    front TEXT NOT NULL,
    back TEXT NOT NULL,
    reps INTEGER NOT NULL DEFAULT 0,
    lapses INTEGER NOT NULL DEFAULT 0,
    fail_streak INTEGER NOT NULL DEFAULT 0,
    ease REAL NOT NULL DEFAULT 2.5,
    interval_days INTEGER NOT NULL DEFAULT 0,
    due_date TEXT,
    last_reviewed_at TEXT,
    suspended INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    UNIQUE (program_notion_id, card_key)
  );
  CREATE INDEX idx_card_due ON card(due_date);

  CREATE TABLE card_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    card_id INTEGER NOT NULL REFERENCES card(id) ON DELETE CASCADE,
    rating TEXT NOT NULL,
    day TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX idx_card_log_day ON card_log(day);

  CREATE TABLE assessment (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    program_id INTEGER REFERENCES program(id) ON DELETE CASCADE,
    program_notion_id INTEGER REFERENCES program_notion(id) ON DELETE CASCADE,
    kind TEXT NOT NULL,
    score INTEGER NOT NULL,
    total INTEGER NOT NULL,
    duration_s INTEGER NOT NULL DEFAULT 0,
    detail TEXT NOT NULL DEFAULT '[]',
    day TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX idx_assessment_program ON assessment(program_id, created_at);

  CREATE TABLE document (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    program_id INTEGER NOT NULL REFERENCES program(id) ON DELETE CASCADE,
    file_name TEXT NOT NULL,
    kind TEXT NOT NULL,
    char_count INTEGER NOT NULL,
    created_at TEXT NOT NULL
  );
  `,
  // v3 : matières (dossiers) qui regroupent les cours. Chaque cours existant est rangé
  // dans une matière de même nom ; l'élève peut ensuite renommer et déplacer.
  `
  CREATE TABLE subject (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  ALTER TABLE program ADD COLUMN subject_id INTEGER REFERENCES subject(id) ON DELETE SET NULL;
  INSERT INTO subject (name, created_at) SELECT title, MIN(created_at) FROM program GROUP BY title;
  UPDATE program SET subject_id = (SELECT s.id FROM subject s WHERE s.name = program.title);
  `,
];

export const SCHEMA_VERSION = MIGRATIONS.length;

export async function migrate(db: SQLiteDatabase): Promise<void> {
  // WAL n'existe pas dans la version WebAssembly de SQLite (aperçu web).
  if (Platform.OS !== 'web') await db.execAsync('PRAGMA journal_mode = WAL;');
  await db.execAsync('PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;
  while (version < MIGRATIONS.length) {
    const sql = MIGRATIONS[version];
    await db.withTransactionAsync(async () => {
      await db.execAsync(sql);
    });
    version += 1;
    await db.execAsync(`PRAGMA user_version = ${version}`);
  }
}
