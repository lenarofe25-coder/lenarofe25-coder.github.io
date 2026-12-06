import { db, stamp, touch } from "./db";
import { buildRange } from "./timer";
import type { RefType, TimeSession } from "./types";

/**
 * Les journaux (lecture, tricot, révisions, anglais) peuvent porter une durée.
 * Le temps est TOUJOURS compté via la table des séances : une entrée avec des minutes
 * crée (ou réutilise, si elle vient du chronomètre) exactement une séance liée. Jamais de double comptage.
 */
export type LogTable = "readingLogs" | "knitLogs" | "studyLogs" | "listening" | "speaking" | "writing";

interface LogLike {
  id: string;
  date: string;
  minutes: number;
  sessionId?: string;
}

export async function saveLog<T extends LogLike>(
  tableName: LogTable,
  log: Omit<T, "id" | "createdAt" | "updatedAt"> & { id?: string },
  ctx: { activityId: string; label: string; refType?: RefType; refId?: string },
): Promise<T> {
  return db.transaction("rw", [db.table(tableName), db.sessions], async () => {
    const table = db.table<T, string>(tableName);
    const prev = log.id ? await table.get(log.id) : undefined;
    let record = (prev ? touch({ ...prev, ...log }) : stamp(log as object)) as unknown as T;
    const minutes = Math.max(0, Number(record.minutes) || 0);
    let session: TimeSession | undefined = record.sessionId ? await db.sessions.get(record.sessionId) : undefined;

    if (session) {
      if (minutes === 0 && session.source === "log") {
        await db.sessions.delete(session.id);
        record = { ...record, sessionId: undefined };
      } else if (minutes > 0) {
        const keepStart = new Date(session.start);
        const sameDay = session.date === record.date;
        const startTime = sameDay ? keepStart.toTimeString().slice(0, 5) : undefined;
        const { start, end } = buildRange(record.date, startTime, minutes);
        session = touch({ ...session, date: record.date, start, end, seconds: Math.round(minutes * 60), logTable: tableName, logId: record.id, refType: ctx.refType, refId: ctx.refId, note: session.note || ctx.label });
        await db.sessions.put(session);
      }
    } else if (minutes > 0) {
      const { start, end } = buildRange(record.date, undefined, minutes);
      const s: TimeSession = stamp({
        activityId: ctx.activityId, date: record.date, start, end, seconds: Math.round(minutes * 60), source: "log" as const,
        note: ctx.label, logTable: tableName, logId: record.id, refType: ctx.refType, refId: ctx.refId,
      });
      await db.sessions.add(s);
      record = { ...record, sessionId: s.id };
    }
    await table.put(record);
    return record;
  });
}

export async function deleteLog(tableName: LogTable, id: string) {
  await db.transaction("rw", [db.table(tableName), db.sessions], async () => {
    const table = db.table<LogLike, string>(tableName);
    const log = await table.get(id);
    if (!log) return;
    if (log.sessionId) {
      const s = await db.sessions.get(log.sessionId);
      if (s?.source === "log") await db.sessions.delete(s.id);
      else if (s) await db.sessions.put({ ...s, logTable: undefined, logId: undefined });
    }
    await table.delete(id);
  });
}
