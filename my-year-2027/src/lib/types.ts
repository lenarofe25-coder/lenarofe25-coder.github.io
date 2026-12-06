/**
 * Modèle de données de MY YEAR 2027.
 * Chaque enregistrement possède un identifiant unique (UUID) et des dates de création/mise à jour,
 * ce qui permettra d'ajouter plus tard une synchronisation entre appareils (fusion par updatedAt).
 */

export type ISODate = string; // "yyyy-MM-dd" en heure locale
export type ISODateTime = string; // ISO 8601 complet

export interface Base {
  id: string;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export type ActivityKind = "reading" | "english" | "knitting" | "study" | "custom";

export interface Activity extends Base {
  name: string;
  kind: ActivityKind;
  color: string; // couleur principale
  icon: string; // nom d'icône (voir components/icons)
  order: number;
  archived: boolean;
}

export interface ScheduleEntry extends Base {
  weekday: number; // 1 = lundi … 7 = dimanche (ISO)
  activityId: string;
  title: string;
  startTime?: string; // "HH:mm"
  duration: number; // minutes
  order: number;
}

export type TaskStatus = "todo" | "done" | "postponed";

export interface Task extends Base {
  date: ISODate;
  title: string;
  activityId?: string;
  startTime?: string;
  duration: number; // minutes prévues
  status: TaskStatus;
  doneAt?: ISODateTime;
  source: "schedule" | "custom";
  templateId?: string;
  edited: boolean; // modifiée à la main : ne pas régénérer
  postponedTo?: ISODate;
  postponedFrom?: ISODate;
  note?: string;
  order: number;
}

export interface GeneratedDay {
  date: ISODate;
}

export type RefType = "book" | "knit" | "chapter" | "subject" | "english" | "task";

export interface TimeSession extends Base {
  activityId: string;
  taskId?: string;
  date: ISODate;
  start: ISODateTime;
  end: ISODateTime;
  seconds: number;
  source: "timer" | "manual" | "log";
  note?: string;
  /** Lien vers l'entrée de journal (lecture, tricot, révision…) qui a créé ou utilise cette séance. */
  logTable?: string;
  logId?: string;
  /** Contexte facultatif (livre, projet, matière…). */
  refType?: RefType;
  refId?: string;
}

export interface ActiveTimer {
  id: "active";
  activityId: string;
  taskId?: string;
  label: string;
  startedAt: ISODateTime;
  accumulatedMs: number; // temps écoulé avant la dernière reprise
  runningSince: ISODateTime | null; // null = en pause
  refType?: RefType;
  refId?: string;
}

export type Frequency =
  | { type: "daily" } // tous les jours actifs (hors jours de repos)
  | { type: "weekdays"; days: number[] } // jours ISO précis
  | { type: "weekly"; times: number }; // n fois par semaine

export interface Habit extends Base {
  name: string;
  goal: string; // ex. « 20 minutes », « 5 mots »
  frequency: Frequency;
  color: string;
  activityId?: string;
  time?: string;
  duration?: number;
  archived: boolean;
  order: number;
}

export interface HabitLog extends Base {
  habitId: string;
  date: ISODate;
}

export type BookStatus = "toread" | "reading" | "finished" | "abandoned";

export interface Book extends Base {
  title: string;
  author: string;
  genre: string;
  totalPages: number;
  startDate?: ISODate;
  endDate?: ISODate;
  status: BookStatus;
  rating: number; // 0-5
  description: string;
  review: string;
  coverId?: string;
  coverColor: string;
  // Journal de lecture
  summary: string;
  favoriteCharacters: string;
  quotes: string[];
  learned: string;
  photoIds: string[];
}

export interface ReadingLog extends Base {
  bookId: string;
  date: ISODate;
  startPage: number;
  endPage: number;
  pages: number;
  minutes: number;
  notes: string;
  sessionId?: string;
}

export type WordStatus = "new" | "review" | "learning" | "mastered";

export interface SrsState {
  box: number; // 0-5 (Leitner)
  due: ISODate;
  reps: number;
  lapses: number;
  lastReview?: ISODate;
}

export interface Word extends Base {
  word: string;
  translation: string;
  phonetic: string;
  example: string;
  exampleTranslation: string;
  date: ISODate;
  category: string;
  status: WordStatus;
  mastery: number; // 0-100
  srs: SrsState;
}

export interface GrammarLesson extends Base {
  title: string;
  rule: string;
  explanation: string;
  examples: string;
  exercises: string;
  result: string; // ex. « 8/10 »
  date: ISODate;
  mastery: number; // 1-5
}

export type MediaType = "podcast" | "video" | "film" | "series" | "other";

export interface ListeningLog extends Base {
  date: ISODate;
  mediaType: MediaType;
  title: string;
  minutes: number;
  comprehension: number; // 1-5
  newWords: string;
  comment: string;
  sessionId?: string;
}

export interface SpeakingLog extends Base {
  date: ISODate;
  topic: string;
  minutes: number;
  difficulties: string;
  newWords: string;
  notes: string;
  audioId?: string;
  sessionId?: string;
}

export interface WritingLog extends Base {
  date: ISODate;
  topic: string;
  text: string;
  wordCount: number;
  corrections: string;
  frequentErrors: string;
  minutes: number;
  sessionId?: string;
}

export type Cefr = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
export const SKILLS = ["vocabulary", "grammar", "listening", "reading", "speaking", "writing"] as const;
export type Skill = (typeof SKILLS)[number];

export interface Assessment extends Base {
  date: ISODate;
  levels: Record<Skill, Cefr>;
  overall: Cefr;
  notes: string;
}

export type KnitStatus = "idea" | "inprogress" | "finished" | "paused";

export interface KnitProject extends Base {
  name: string;
  photoId?: string;
  description: string;
  type: string;
  pattern: string;
  startDate?: ISODate;
  endDate?: ISODate;
  status: KnitStatus;
  difficulty: number; // 1-5
  yarnBrand: string;
  yarnRef: string;
  yarnComposition: string;
  yarnColor: string;
  yarnLot: string;
  yarnQuantity: number; // grammes
  needleSize: string;
  machine: string;
  rows: number;
  stitches: number;
  techniques: string[];
}

export interface KnitLog extends Base {
  projectId: string;
  date: ISODate;
  photoId?: string;
  rows: number;
  minutes: number;
  difficulties: string;
  techniquesLearned: string[];
  notes: string;
  sessionId?: string;
}

export interface Subject extends Base {
  name: string;
  color: string;
  order: number;
}

export type ChapterStatus = "tolearn" | "inprogress" | "toreview" | "mastered";

export interface Chapter extends Base {
  subjectId: string;
  title: string;
  status: ChapterStatus;
  course: string; // notes de cours
  sheet: string; // fiche de révision
  order: number;
  srsBox: number;
  nextReview?: ISODate;
  reminderTime?: string; // "HH:mm"
}

export type StudyItemKind = "exercise" | "mock";

export interface StudyItem extends Base {
  subjectId: string;
  chapterId?: string;
  kind: StudyItemKind;
  title: string;
  date: ISODate;
  score?: number;
  outOf: number;
  notes: string;
}

export interface StudyLog extends Base {
  date: ISODate;
  minutes: number;
  subjectId: string;
  chapterId?: string;
  goal: string;
  work: string;
  difficulties: string;
  result: string;
  nextReview?: ISODate;
  sessionId?: string;
}

export interface JournalEntry extends Base {
  date: ISODate;
  mood: number; // 1-5, 0 = non renseignée
  text: string;
  photoIds: string[];
  highlights: string;
  gratitude: string;
  proud: string;
  difficulties: string;
  learned: string;
  tomorrow: string;
}

export interface Media {
  id: string;
  blob: Blob;
  type: string;
  createdAt: ISODateTime;
}

export interface Goals {
  books: number;
  pages: number;
  words: number;
  hours: number;
  knitProjects: number;
  studyHours: number;
  chapters: number;
}

export type Ambience = "poudre" | "lavande" | "sauge";

export interface Profile {
  id: "me";
  firstName: string;
  photoId?: string;
  year: number;
  goals: Goals;
  restDays: number[]; // jours ISO
  ambience: Ambience;
  reduceMotion: boolean;
  notifications: boolean;
  weeklyGoalMinutes: number;
  onboarded: boolean;
  startDate: ISODate; // premier jour d'utilisation : pas de tâches générées avant
  lastExportAt?: ISODateTime;
  updatedAt: ISODateTime;
}
