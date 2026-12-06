"use client";
import { useLiveQuery } from "dexie-react-hooks";
import { db, stamp, touch } from "@/lib/db";
import { todayKey } from "@/lib/dates";
import { saveLog, deleteLog } from "@/lib/logs";
import { ACTIVITY_IDS } from "@/lib/seed";
import { COVER_COLORS } from "@/lib/colors";
import type { Book, BookStatus, ReadingLog } from "@/lib/types";
import { Sheet } from "../ui/sheet";
import { ColorPicker, Field, Input, NumberInput, PhotoPicker, Select, Stars, Textarea } from "../ui/fields";
import { useFeedback } from "../ui/feedback";
import { FormFooter, Grid, Stack, num, useDraft } from "./common";

export const BOOK_STATUS: Record<BookStatus, string> = { toread: "À lire", reading: "En cours", finished: "Terminé", abandoned: "Abandonné" };

export function emptyBook(): Omit<Book, "id" | "createdAt" | "updatedAt"> {
  return {
    title: "", author: "", genre: "", totalPages: 0, status: "toread", rating: 0, description: "", review: "",
    coverColor: COVER_COLORS[Math.floor(Math.random() * 6)], summary: "", favoriteCharacters: "", quotes: [], learned: "", photoIds: [],
  };
}

export function BookSheet({ open, onClose, book, onSaved }: { open: boolean; onClose: () => void; book?: Book; onSaved?: (b: Book) => void }) {
  const { toast } = useFeedback();
  const { draft, set, errors, setErrors } = useDraft(() => ({ ...emptyBook(), ...book, totalPages: (book?.totalPages ?? "") as number | "" }), open);

  const save = async () => {
    const e: Record<string, string> = {};
    if (!draft.title.trim()) e.title = "Le titre est obligatoire.";
    if (draft.endDate && draft.startDate && draft.endDate < draft.startDate) e.endDate = "La fin est avant le début.";
    setErrors(e);
    if (Object.keys(e).length) return;
    const data = { ...draft, title: draft.title.trim(), author: draft.author.trim(), totalPages: num(draft.totalPages) };
    if (data.status === "finished" && !data.endDate) data.endDate = todayKey();
    if ((data.status === "reading" || data.status === "finished") && !data.startDate) data.startDate = todayKey();
    const saved = book ? touch({ ...book, ...data }) : (stamp(data) as Book);
    await db.books.put(saved);
    toast(book ? "Livre mis à jour" : "Livre ajouté à ta bibliothèque");
    onSaved?.(saved);
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title={book ? "Modifier le livre" : "Nouveau livre"} footer={<FormFooter onSave={save} />}>
      <Stack>
        <div className="grid grid-cols-[110px_1fr] gap-4">
          <div>
            <PhotoPicker value={draft.coverId} onChange={(v) => set("coverId", v)} label="Couverture" aspect="aspect-[2/3]" />
          </div>
          <div className="space-y-3">
            <Field label="Titre" error={errors.title}><Input value={draft.title} onChange={(e) => set("title", e.target.value)} placeholder="Orgueil et Préjugés" invalid={!!errors.title} /></Field>
            <Field label="Auteur·ice"><Input value={draft.author} onChange={(e) => set("author", e.target.value)} placeholder="Jane Austen" /></Field>
          </div>
        </div>
        {!draft.coverId && <Field label="Couleur de couverture"><ColorPicker value={draft.coverColor} onChange={(c) => set("coverColor", c)} colors={COVER_COLORS} /></Field>}
        <Grid>
          <Field label="Genre"><Input value={draft.genre} onChange={(e) => set("genre", e.target.value)} placeholder="Romance, classique…" list="genres" /></Field>
          <Field label="Pages"><NumberInput value={draft.totalPages} onChange={(v) => set("totalPages", v as number)} placeholder="320" /></Field>
        </Grid>
        <datalist id="genres">{["Roman", "Classique", "Romance", "Fantasy", "Thriller", "Développement personnel", "Biographie", "Essai", "Poésie", "Science-fiction", "Policier", "Manga"].map((g) => <option key={g} value={g} />)}</datalist>
        <Field label="Statut">
          <Select value={draft.status} onChange={(e) => set("status", e.target.value as BookStatus)}>
            {Object.entries(BOOK_STATUS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </Select>
        </Field>
        <Grid>
          <Field label="Début"><Input type="date" value={draft.startDate ?? ""} onChange={(e) => set("startDate", e.target.value || undefined)} /></Field>
          <Field label="Fin" error={errors.endDate}><Input type="date" value={draft.endDate ?? ""} onChange={(e) => set("endDate", e.target.value || undefined)} /></Field>
        </Grid>
        <Field label="Ma note"><Stars value={draft.rating} onChange={(v) => set("rating", v)} size={28} /></Field>
        <Field label="Description"><Textarea value={draft.description} onChange={(e) => set("description", e.target.value)} placeholder="De quoi parle ce livre ?" /></Field>
        <Field label="Mon avis"><Textarea value={draft.review} onChange={(e) => set("review", e.target.value)} placeholder="Ce que j’en ai pensé…" /></Field>
      </Stack>
    </Sheet>
  );
}

/** Séance de lecture : pages de départ/arrivée, durée (liée au suivi du temps), notes. */
export function ReadingLogSheet({ open, onClose, bookId, log, sessionId, minutes, date }: { open: boolean; onClose: () => void; bookId?: string; log?: ReadingLog; sessionId?: string; minutes?: number; date?: string }) {
  const { toast } = useFeedback();
  const books = useLiveQuery(() => db.books.toArray(), []) ?? [];
  const logs = useLiveQuery(() => db.readingLogs.toArray(), []) ?? [];
  const { draft, set, setDraft, errors, setErrors } = useDraft(() => ({
    bookId: log?.bookId ?? bookId ?? "",
    date: log?.date ?? date ?? todayKey(),
    startPage: (log?.startPage ?? "") as number | "",
    endPage: (log?.endPage ?? "") as number | "",
    minutes: (log?.minutes ?? minutes ?? "") as number | "",
    notes: log?.notes ?? "",
  }), open);

  const book = books.find((b) => b.id === draft.bookId);
  const lastPage = logs.filter((l) => l.bookId === draft.bookId && l.id !== log?.id).reduce((a, l) => Math.max(a, l.endPage), 0);
  const pickBook = (id: string) => {
    const last = logs.filter((l) => l.bookId === id).reduce((a, l) => Math.max(a, l.endPage), 0);
    setDraft((d) => ({ ...d, bookId: id, startPage: d.startPage === "" || !log ? last : d.startPage }));
  };

  const save = async () => {
    const e: Record<string, string> = {};
    if (!draft.bookId) e.bookId = "Choisis un livre.";
    const sp = num(draft.startPage), ep = num(draft.endPage);
    if (ep < sp) e.endPage = "La page d’arrivée doit être après la page de départ.";
    if (book?.totalPages && ep > book.totalPages) e.endPage = `Ce livre a ${book.totalPages} pages.`;
    setErrors(e);
    if (Object.keys(e).length) return;
    await saveLog<ReadingLog>("readingLogs", {
      id: log?.id, bookId: draft.bookId, date: draft.date, startPage: sp, endPage: ep, pages: ep - sp, minutes: num(draft.minutes),
      notes: draft.notes, sessionId: log?.sessionId ?? sessionId,
    }, { activityId: ACTIVITY_IDS.reading, label: book ? `Lecture · ${book.title}` : "Lecture", refType: "book", refId: draft.bookId });
    if (book) {
      let patch: Partial<Book> = {};
      if (book.status === "toread") patch = { status: "reading", startDate: book.startDate ?? draft.date };
      if (book.totalPages && ep >= book.totalPages && book.status !== "finished") {
        patch = { ...patch, status: "finished", endDate: draft.date };
        toast("Livre terminé, bravo !");
      }
      if (Object.keys(patch).length) await db.books.put(touch({ ...book, ...patch }));
    }
    toast(log ? "Séance modifiée" : `${ep - sp} pages enregistrées`);
    onClose();
  };

  const active = books.filter((b) => b.status === "reading" || b.status === "toread" || b.id === draft.bookId);
  return (
    <Sheet open={open} onClose={onClose} title={log ? "Modifier la séance" : "Séance de lecture"} subtitle={book ? `${book.title}${lastPage ? ` · dernière page lue : ${lastPage}` : ""}` : undefined}
      footer={<FormFooter onSave={save} onDelete={log ? async () => { await deleteLog("readingLogs", log.id); toast("Séance supprimée"); onClose(); } : undefined} deleteLabel="cette séance" />}>
      <Stack>
        {books.length === 0 ? (
          <p className="rounded-2xl bg-cream p-4 text-sm text-muted">Ajoute d’abord un livre dans ta bibliothèque.</p>
        ) : (
          <Field label="Livre" error={errors.bookId}>
            <Select value={draft.bookId} onChange={(e) => pickBook(e.target.value)} aria-invalid={!!errors.bookId}>
              <option value="">Choisir un livre…</option>
              {active.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
            </Select>
          </Field>
        )}
        <Field label="Date"><Input type="date" value={draft.date} onChange={(e) => set("date", e.target.value)} /></Field>
        <Grid>
          <Field label="Page de départ"><NumberInput value={draft.startPage} onChange={(v) => set("startPage", v)} /></Field>
          <Field label="Page d’arrivée" error={errors.endPage}><NumberInput value={draft.endPage} onChange={(v) => set("endPage", v)} /></Field>
        </Grid>
        <p className="-mt-1 text-sm text-muted">Pages lues : <strong className="text-ink">{Math.max(0, num(draft.endPage) - num(draft.startPage))}</strong></p>
        <Field label="Temps consacré (minutes)" hint={sessionId || log?.sessionId ? "Lié à ta séance chronométrée." : "Ajouté automatiquement à ton suivi du temps."}>
          <NumberInput value={draft.minutes} onChange={(v) => set("minutes", v)} placeholder="30" />
        </Field>
        <Field label="Notes"><Textarea value={draft.notes} onChange={(e) => set("notes", e.target.value)} placeholder="Une scène, une émotion, une idée…" /></Field>
      </Stack>
    </Sheet>
  );
}
