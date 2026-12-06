import { db, stamp, touch } from "./db";
import { toKey } from "./dates";
import type { ActiveTimer, RefType, TimeSession } from "./types";

/**
 * Chronomètre persistant : l'état est enregistré dans IndexedDB avec des horodatages,
 * donc fermer l'application ne perd rien (le temps continue de s'écouler pendant la fermeture).
 * TERMINER lit puis supprime le minuteur dans la même transaction : une séance ne peut pas être enregistrée deux fois.
 */

export function elapsedMs(t: ActiveTimer, now = Date.now()): number {
  return t.accumulatedMs + (t.runningSince ? now - new Date(t.runningSince).getTime() : 0);
}

export async function startTimer(opts: { activityId: string; label: string; taskId?: string; refType?: RefType; refId?: string }) {
  return db.transaction("rw", db.timer, async () => {
    const existing = await db.timer.get("active");
    if (existing) throw new Error("Un minuteur est déjà en cours. Termine-le avant d’en lancer un autre.");
    const now = new Date().toISOString();
    const t: ActiveTimer = { id: "active", startedAt: now, accumulatedMs: 0, runningSince: now, ...opts };
    await db.timer.put(t);
    return t;
  });
}

export async function pauseTimer() {
  await db.transaction("rw", db.timer, async () => {
    const t = await db.timer.get("active");
    if (!t || !t.runningSince) return;
    await db.timer.put({ ...t, accumulatedMs: elapsedMs(t), runningSince: null });
  });
}

export async function resumeTimer() {
  await db.transaction("rw", db.timer, async () => {
    const t = await db.timer.get("active");
    if (!t || t.runningSince) return;
    await db.timer.put({ ...t, runningSince: new Date().toISOString() });
  });
}

export async function cancelTimer() {
  await db.timer.delete("active");
}

/** Termine et enregistre la séance. Retourne null si rien à enregistrer (déjà terminé ou < 30 s). */
export async function finishTimer(opts: { completeTask?: boolean } = {}): Promise<TimeSession | null> {
  return db.transaction("rw", [db.timer, db.sessions, db.tasks], async () => {
    const t = await db.timer.get("active");
    if (!t) return null;
    await db.timer.delete("active");
    const ms = elapsedMs(t);
    if (ms < 30_000) return null;
    const end = new Date();
    const start = new Date(t.startedAt);
    const s: TimeSession = stamp({
      activityId: t.activityId, taskId: t.taskId, date: toKey(start), start: start.toISOString(), end: end.toISOString(),
      seconds: Math.round(ms / 1000), source: "timer" as const, note: t.label, refType: t.refType, refId: t.refId,
    });
    await db.sessions.add(s);
    if (opts.completeTask !== false && t.taskId) {
      const task = await db.tasks.get(t.taskId);
      if (task && task.status === "todo") await db.tasks.put(touch({ ...task, status: "done", doneAt: end.toISOString() }));
    }
    return s;
  });
}

/* ---------- Séances manuelles ---------- */

export function buildRange(date: string, startTime: string | undefined, minutes: number) {
  const [h, m] = (startTime || "12:00").split(":").map(Number);
  const [y, mo, d] = date.split("-").map(Number);
  const start = new Date(y, mo - 1, d, h || 0, m || 0);
  const end = new Date(start.getTime() + minutes * 60_000);
  return { start: start.toISOString(), end: end.toISOString() };
}

export async function addManualSession(input: { activityId: string; date: string; startTime?: string; minutes: number; note?: string; taskId?: string; refType?: RefType; refId?: string }) {
  if (!(input.minutes > 0)) throw new Error("La durée doit être supérieure à 0.");
  const { start, end } = buildRange(input.date, input.startTime, input.minutes);
  const s: TimeSession = stamp({
    activityId: input.activityId, date: input.date, start, end, seconds: Math.round(input.minutes * 60), source: "manual" as const,
    note: input.note, taskId: input.taskId, refType: input.refType, refId: input.refId,
  });
  await db.sessions.add(s);
  return s;
}

export async function updateSession(id: string, patch: { date?: string; startTime?: string; minutes?: number; note?: string; activityId?: string }) {
  const s = await db.sessions.get(id);
  if (!s) return;
  const date = patch.date ?? s.date;
  const minutes = patch.minutes ?? s.seconds / 60;
  const startTime = patch.startTime ?? new Date(s.start).toTimeString().slice(0, 5);
  const { start, end } = buildRange(date, startTime, minutes);
  await db.sessions.put(touch({ ...s, ...(patch.activityId ? { activityId: patch.activityId } : {}), note: patch.note ?? s.note, date, start, end, seconds: Math.round(minutes * 60) }));
}

export async function deleteSession(id: string) {
  await db.transaction("rw", db.tables, async () => {
    const s = await db.sessions.get(id);
    if (!s) return;
    await db.sessions.delete(id);
    if (s.logTable && s.logId) {
      const table = db.table(s.logTable);
      const log = await table.get(s.logId);
      if (log) await table.put({ ...log, sessionId: undefined, updatedAt: new Date().toISOString() });
    }
  });
}
