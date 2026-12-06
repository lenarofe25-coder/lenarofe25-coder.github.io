import { z } from "zod";
import { db, DATA_TABLES } from "./db";
import { ensureSeed } from "./seed";

const FORMAT = "my-year-2027-backup";
const VERSION = 1;

function blobToDataUrl(b: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.onerror = () => rej(r.error);
    r.readAsDataURL(b);
  });
}
async function dataUrlToBlob(u: string): Promise<Blob> {
  return (await fetch(u)).blob();
}

/** Exporte toutes les données (photos et audios compris) dans un seul fichier JSON. */
export async function exportAll(opts: { includeMedia?: boolean } = {}): Promise<Blob> {
  const tables: Record<string, unknown[]> = {};
  for (const name of DATA_TABLES) tables[name] = await db.table(name).toArray();
  const media: { id: string; type: string; createdAt: string; data: string }[] = [];
  if (opts.includeMedia !== false) {
    for (const m of await db.media.toArray()) media.push({ id: m.id, type: m.type, createdAt: m.createdAt, data: await blobToDataUrl(m.blob) });
  }
  const payload = { format: FORMAT, version: VERSION, exportedAt: new Date().toISOString(), tables, media };
  const p = await db.profile.get("me");
  if (p) await db.profile.put({ ...p, lastExportAt: payload.exportedAt });
  return new Blob([JSON.stringify(payload)], { type: "application/json" });
}

const Row = z.object({ id: z.string().optional(), date: z.string().optional() }).passthrough();
const Schema = z.object({
  format: z.literal(FORMAT),
  version: z.number().int().min(1),
  exportedAt: z.string(),
  tables: z.record(z.string(), z.array(Row)),
  media: z.array(z.object({ id: z.string(), type: z.string(), createdAt: z.string(), data: z.string() })).optional(),
});

export interface ImportSummary {
  records: number;
  media: number;
  exportedAt: string;
}

/** Remplace toutes les données par celles du fichier (après validation complète). */
export async function importAll(file: File): Promise<ImportSummary> {
  let json: unknown;
  try {
    json = JSON.parse(await file.text());
  } catch {
    throw new Error("Ce fichier n’est pas un JSON valide.");
  }
  const parsed = Schema.safeParse(json);
  if (!parsed.success) throw new Error("Ce fichier n’est pas une sauvegarde MY YEAR 2027.");
  if (parsed.data.version > VERSION) throw new Error("Cette sauvegarde vient d’une version plus récente de l’application.");
  const { tables, media = [] } = parsed.data;
  if (!tables.profile?.length) throw new Error("La sauvegarde ne contient pas de profil.");
  const blobs = await Promise.all(media.map(async (m) => ({ id: m.id, type: m.type, createdAt: m.createdAt, blob: await dataUrlToBlob(m.data) })));
  let records = 0;
  await db.transaction("rw", db.tables, async () => {
    for (const t of db.tables) await t.clear();
    for (const name of DATA_TABLES) {
      const rows = tables[name] ?? [];
      records += rows.length;
      if (rows.length) await db.table(name).bulkPut(rows);
    }
    if (blobs.length) await db.media.bulkPut(blobs);
  });
  return { records, media: blobs.length, exportedAt: parsed.data.exportedAt };
}

export async function resetAll() {
  await db.transaction("rw", db.tables, async () => {
    for (const t of db.tables) await t.clear();
  });
  await ensureSeed();
}

export async function storageInfo() {
  if (typeof navigator === "undefined" || !navigator.storage) return null;
  const [estimate, persisted] = await Promise.all([navigator.storage.estimate(), navigator.storage.persisted?.() ?? Promise.resolve(false)]);
  return { usage: estimate.usage ?? 0, quota: estimate.quota ?? 0, persisted };
}

export async function requestPersistence() {
  if (typeof navigator === "undefined" || !navigator.storage?.persist) return false;
  return navigator.storage.persist();
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
