/** Types du domaine MEMYA, indépendants de React et de SQLite. */

export type SchoolStage = 'college' | 'lycee' | 'superieur' | 'pro' | 'autre';

export type GoalKey = 'exam' | 'gaps' | 'ahead' | 'curiosity' | 'contest';

export type DifficultyKey = 'memory' | 'focus' | 'organisation' | 'understanding' | 'stress' | 'method';

export type Profile = {
  firstName: string;
  stage: SchoolStage;
  grade: string; // ex. « 3e », « Terminale », « Bac+2 »
  institution: string; // établissement ou formation, facultatif
  track: string; // filière, facultatif
  goals: GoalKey[];
  difficulties: DifficultyKey[];
  dailyMinutes: number;
  daysPerWeek: number;
  createdAt: string;
};

/** Ce que l'étudiant déclare savoir d'une notion avant de commencer. */
export type SelfLevel = 'unknown' | 'fragile' | 'known';

/** Une notion du catalogue (ou saisie par l'étudiant). */
export type NotionSpec = {
  key: string;
  title: string;
  summary: string;
  difficulty: 1 | 2 | 3;
  minutes: number; // durée estimée d'une première étude
  prereqs: string[]; // clés d'autres notions de la même matière
};

export type SubjectSpec = {
  key: string;
  title: string;
  stages: SchoolStage[];
  levelLabel: string; // ex. « Collège · cycle 4 »
  description: string;
  notions: NotionSpec[];
};

export type Rating = 'again' | 'hard' | 'good' | 'easy';

export type Stage = 'new' | 'learning' | 'consolidating' | 'mastered';

/** État de mémorisation d'une notion (répétition espacée). */
export type ReviewState = {
  reps: number; // révisions réussies d'affilée
  lapses: number; // échecs cumulés
  failStreak: number; // échecs consécutifs récents
  ease: number; // facteur de facilité (SM-2)
  intervalDays: number;
  dueDate: string | null; // AAAA-MM-JJ ; null = jamais étudiée
  lastReviewedAt: string | null; // ISO
  selfLevel: SelfLevel;
};

/** Notion d'un programme, telle que stockée. */
export type ProgramNotion = NotionSpec & {
  id: number;
  programId: number;
  position: number;
  plannedDate: string | null;
  state: ReviewState;
};

/** Matière : un dossier qui regroupe un ou plusieurs cours. */
export type Subject = { id: number; name: string; createdAt: string };

/** Cours (appelé « programme » dans le code) : des notions planifiées, avec leurs fiches et quiz. */
export type Program = {
  id: number;
  title: string;
  /** Matière (dossier) qui contient ce cours. */
  subjectId: number | null;
  subjectKey: string | null; // null = matière personnelle
  levelLabel: string;
  examDate: string | null;
  dailyMinutes: number;
  daysPerWeek: number;
  createdAt: string;
  archived: boolean;
  /** Origine du contenu : catalogue Memya, matière saisie à la main ou cours importé. */
  source: ProgramSource;
};

export type ProgramSource = 'catalog' | 'custom' | 'import';

export type ReviewLogEntry = {
  programNotionId: number;
  rating: Rating;
  kind: 'self' | 'quiz' | 'flashcard';
  createdAt: string; // ISO
};
