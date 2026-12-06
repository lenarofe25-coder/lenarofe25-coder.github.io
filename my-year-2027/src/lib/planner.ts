import { db, stamp, touch } from "./db";
import { isoDay, todayKey } from "./dates";
import type { ISODate, ScheduleEntry, Task } from "./types";

/**
 * Le planning hebdomadaire est un modèle ; les tâches d'un jour sont créées (« matérialisées »)
 * la première fois que ce jour est consulté. On peut ensuite les cocher, déplacer, reporter…
 */
export async function ensureDay(date: ISODate): Promise<void> {
  const profile = await db.profile.get("me");
  if (!profile || date < profile.startDate) return;
  if (await db.generatedDays.get(date)) return;
  await db.transaction("rw", [db.generatedDays, db.schedule, db.tasks], async () => {
    if (await db.generatedDays.get(date)) return;
    const wd = isoDay(date);
    const entries = (await db.schedule.where("weekday").equals(wd).toArray()).sort((a, b) => a.order - b.order);
    const existing = await db.tasks.where("date").equals(date).toArray();
    const known = new Set(existing.map((t) => t.templateId).filter(Boolean));
    // évite les doublons si le planning a été recréé (mêmes activité + intitulé déjà présents ce jour-là)
    const same = new Set(existing.filter((t) => t.source === "schedule").map((t) => `${t.activityId}|${t.title}`));
    const fresh: Task[] = entries
      .filter((e) => !known.has(e.id) && !same.has(`${e.activityId}|${e.title}`))
      .map((e, i) =>
        stamp({
          date, title: e.title, activityId: e.activityId, startTime: e.startTime, duration: e.duration,
          status: "todo" as const, source: "schedule" as const, templateId: e.id, edited: false, order: e.order ?? i,
        }));
    if (fresh.length) await db.tasks.bulkAdd(fresh);
    await db.generatedDays.put({ date });
  });
}

/** Après une modification du planning : on régénère les jours à venir (sans toucher aux tâches faites ou modifiées). */
export async function regenerateFromToday(): Promise<void> {
  const today = todayKey();
  await db.transaction("rw", [db.tasks, db.generatedDays, db.sessions], async () => {
    const future = await db.tasks.where("date").aboveOrEqual(today).toArray();
    const withTime = new Set((await db.sessions.where("date").aboveOrEqual(today).toArray()).map((s) => s.taskId).filter(Boolean));
    const removable = future.filter((t) => t.source === "schedule" && t.status === "todo" && !t.edited && !withTime.has(t.id));
    await db.tasks.bulkDelete(removable.map((t) => t.id));
    await db.generatedDays.where("date").aboveOrEqual(today).delete();
  });
  await ensureDay(today);
}

export async function addTask(input: Pick<Task, "date" | "title" | "duration"> & Partial<Pick<Task, "activityId" | "startTime" | "note">>) {
  const count = await db.tasks.where("date").equals(input.date).count();
  const t: Task = stamp({ ...input, status: "todo" as const, source: "custom" as const, edited: true, order: 100 + count });
  await db.tasks.add(t);
  return t;
}

export async function updateTask(id: string, patch: Partial<Task>) {
  const t = await db.tasks.get(id);
  if (!t) return;
  await db.tasks.put(touch({ ...t, ...patch, edited: true }));
}

export async function deleteTask(id: string) {
  await db.transaction("rw", [db.tasks, db.sessions], async () => {
    await db.tasks.delete(id);
    // les séances chronométrées restent comptées, elles perdent seulement le lien vers la tâche
    const linked = await db.sessions.where("taskId").equals(id).toArray();
    for (const s of linked) await db.sessions.put({ ...s, taskId: undefined });
  });
}

export async function toggleTask(id: string) {
  const t = await db.tasks.get(id);
  if (!t) return;
  const done = t.status !== "done";
  await db.tasks.put(touch({ ...t, status: done ? "done" : "todo", doneAt: done ? new Date().toISOString() : undefined }));
  return done;
}

/** Reporter : la tâche reste visible (barrée « reportée ») et une copie est créée au nouveau jour. */
export async function postponeTask(id: string, to: ISODate) {
  await db.transaction("rw", [db.tasks], async () => {
    const t = await db.tasks.get(id);
    if (!t) return;
    await db.tasks.put(touch({ ...t, status: "postponed", postponedTo: to, edited: true }));
    await db.tasks.add(stamp({
      date: to, title: t.title, activityId: t.activityId, startTime: t.startTime, duration: t.duration, note: t.note,
      status: "todo" as const, source: "custom" as const, edited: true, postponedFrom: t.date, order: 50,
    }));
  });
}

/* ---------- Planning hebdomadaire ---------- */

export async function saveScheduleEntry(entry: Partial<ScheduleEntry> & Pick<ScheduleEntry, "weekday" | "activityId" | "title" | "duration">) {
  if (entry.id) {
    const cur = await db.schedule.get(entry.id);
    if (cur) await db.schedule.put(touch({ ...cur, ...entry } as ScheduleEntry));
  } else {
    const count = await db.schedule.where("weekday").equals(entry.weekday).count();
    await db.schedule.add(stamp({ ...entry, order: count } as Omit<ScheduleEntry, "id" | "createdAt" | "updatedAt">) as ScheduleEntry);
  }
  await regenerateFromToday();
}

export async function deleteScheduleEntry(id: string) {
  await db.schedule.delete(id);
  await regenerateFromToday();
}
