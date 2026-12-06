"use client";
import { useEffect, useState } from "react";
import { db, uid } from "./db";

/** Réduit une photo (max 1400 px, JPEG) avant de la stocker : la base reste légère. */
export async function compressImage(file: Blob, max = 1400, quality = 0.84): Promise<Blob> {
  if (!file.type.startsWith("image/") || file.type === "image/gif" || file.type === "image/svg+xml") return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bmp, 0, 0, w, h);
    const out = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", quality));
    return out && out.size < file.size ? out : file;
  } catch {
    return file;
  }
}

export async function saveMedia(blob: Blob): Promise<string> {
  const id = uid();
  const isImage = blob.type.startsWith("image/");
  const data = isImage ? await compressImage(blob) : blob;
  await db.media.put({ id, blob: data, type: data.type || blob.type, createdAt: new Date().toISOString() });
  return id;
}

export async function deleteMedia(ids: (string | undefined)[]) {
  const list = ids.filter(Boolean) as string[];
  if (list.length) await db.media.bulkDelete(list);
}

const cache = new Map<string, string>();

/** URL d'affichage d'une image/audio stockée (mise en cache pour la session). */
export function useMediaUrl(id?: string): string | undefined {
  const [url, setUrl] = useState<string | undefined>(id ? cache.get(id) : undefined);
  useEffect(() => {
    let alive = true;
    if (!id) { setUrl(undefined); return; }
    if (cache.has(id)) { setUrl(cache.get(id)); return; }
    db.media.get(id).then((m) => {
      if (!alive || !m) return;
      const u = URL.createObjectURL(m.blob);
      cache.set(id, u);
      setUrl(u);
    });
    return () => { alive = false; };
  }, [id]);
  return url;
}

/** Supprime les photos/audios qui ne sont plus référencés nulle part (plus d'une heure, pour ne pas toucher un formulaire ouvert). */
export async function cleanOrphanMedia(): Promise<number> {
  const used = new Set<string>();
  const add = (v?: string | string[]) => (Array.isArray(v) ? v : [v]).forEach((x) => x && used.add(x));
  (await db.books.toArray()).forEach((b) => { add(b.coverId); add(b.photoIds); });
  (await db.knitProjects.toArray()).forEach((p) => add(p.photoId));
  (await db.knitLogs.toArray()).forEach((l) => add(l.photoId));
  (await db.speaking.toArray()).forEach((l) => add(l.audioId));
  (await db.journal.toArray()).forEach((j) => add(j.photoIds));
  add((await db.profile.get("me"))?.photoId);
  const limit = new Date(Date.now() - 3600_000).toISOString();
  const orphans = (await db.media.toArray()).filter((m) => !used.has(m.id) && m.createdAt < limit).map((m) => m.id);
  if (orphans.length) await db.media.bulkDelete(orphans);
  return orphans.length;
}
