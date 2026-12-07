"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Pencil, Play, Plus, Quote, Trash2, X } from "lucide-react";
import { useAppData } from "@/lib/data";
import { db, touch } from "@/lib/db";
import { fmtDuration, longDate, shortDate } from "@/lib/dates";
import { bookProgress } from "@/lib/stats";
import { deleteMedia } from "@/lib/media";
import { deleteLog } from "@/lib/logs";
import { ACTIVITY_IDS } from "@/lib/seed";
import type { Book, ReadingLog } from "@/lib/types";
import { BookSheet, BOOK_STATUS, ReadingLogSheet } from "@/components/forms/reading";
import { BookCover } from "@/components/book-cover";
import { EmptyState, Loading, PageHeader, Section } from "@/components/ui/layout";
import { Button } from "@/components/ui/button";
import { Field, PhotoStrip, Stars, Textarea } from "@/components/ui/fields";
import { ProgressBar } from "@/components/ui/progress";
import { useFeedback } from "@/components/ui/feedback";
import { useTimerControls } from "@/components/timer";

export default function BookPage() {
  return <Suspense fallback={<Loading />}><BookDetail /></Suspense>;
}

function BookDetail() {
  const id = useSearchParams().get("id") ?? "";
  const data = useAppData();
  const router = useRouter();
  const { confirm, toast } = useFeedback();
  const { start } = useTimerControls();
  const [edit, setEdit] = useState(false);
  const [log, setLog] = useState<{ log?: ReadingLog } | null>(null);
  if (!data) return <Loading />;
  const book = data.books.find((b) => b.id === id);
  if (!book) return <div><PageHeader back="/activities/reading/" title="Livre introuvable" /><EmptyState illustration="books" title="Ce livre n’existe plus" /></div>;
  const p = bookProgress(data, book.id);
  const logs = [...p.logs].sort((a, b) => b.date.localeCompare(a.date));

  const remove = async () => {
    if (!(await confirm({ title: "Supprimer ce livre ?", message: "Le livre, ses séances de lecture et son journal seront supprimés. Le temps déjà chronométré reste compté dans tes statistiques globales.", confirm: "Supprimer", danger: true }))) return;
    for (const l of p.logs) await deleteLog("readingLogs", l.id);
    await deleteMedia([book.coverId, ...book.photoIds]);
    await db.books.delete(book.id);
    toast("Livre supprimé");
    router.replace("/activities/reading/");
  };

  return (
    <div>
      <PageHeader back="/activities/reading/" eyebrow={BOOK_STATUS[book.status]} title={book.title} subtitle={book.author}
        action={<Button size="icon" variant="outline" aria-label="Modifier" onClick={() => setEdit(true)}><Pencil size={17} /></Button>} />
      <div className="grid gap-6 sm:grid-cols-[180px_1fr]">
        <div className="mx-auto w-40 sm:w-full"><BookCover book={book} /></div>
        <div>
          <div className="paper p-5">
            <div className="mb-1.5 flex items-end justify-between">
              <p className="font-display text-5xl font-medium leading-none text-ink">{Math.round(p.pct)}<span className="text-2xl">%</span></p>
              <p className="text-sm text-muted">p. {p.current}{book.totalPages ? ` / ${book.totalPages}` : ""}</p>
            </div>
            <ProgressBar value={p.pct} color="#D9688F" height={10} />
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-2xl bg-cream p-2.5"><p className="font-display text-xl text-ink">{fmtDuration(p.seconds, { compact: true })}</p><p className="text-[11px] text-muted">de lecture</p></div>
              <div className="rounded-2xl bg-cream p-2.5"><p className="font-display text-xl text-ink">{p.logs.length}</p><p className="text-[11px] text-muted">séances</p></div>
              <div className="rounded-2xl bg-cream p-2.5"><p className="font-display text-xl text-ink">{p.logs.length ? Math.round(p.logs.reduce((a, l) => a + l.pages, 0) / p.logs.length) : 0}</p><p className="text-[11px] text-muted">pages/séance</p></div>
            </div>
            {book.status !== "finished" && book.status !== "abandoned" && (
              <div className="mt-4 grid grid-cols-2 gap-2">
                <Button onClick={() => start({ activityId: ACTIVITY_IDS.reading, label: `Lecture · ${book.title}`, refType: "book", refId: book.id })}><Play size={15} fill="currentColor" /> Lire (chrono)</Button>
                <Button variant="soft" onClick={() => setLog({})}><Plus size={16} /> Noter des pages</Button>
              </div>
            )}
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 px-1 text-[13px]">
            {book.genre && <><dt className="text-muted">Genre</dt><dd className="font-semibold text-ink">{book.genre}</dd></>}
            {book.startDate && <><dt className="text-muted">Commencé</dt><dd className="font-semibold text-ink">{longDate(book.startDate)}</dd></>}
            {book.endDate && <><dt className="text-muted">{book.status === "abandoned" ? "Abandonné" : "Terminé"}</dt><dd className="font-semibold text-ink">{longDate(book.endDate)}</dd></>}
            <dt className="text-muted">Ma note</dt><dd><Stars value={book.rating} onChange={(v) => db.books.put(touch({ ...book, rating: v }))} size={18} /></dd>
          </dl>
          {book.description && <p className="mt-4 px-1 text-[14px] leading-relaxed text-cocoa">{book.description}</p>}
        </div>
      </div>

      <ReadingJournal book={book} />

      <Section title="Séances de lecture" action={<Button size="sm" variant="soft" onClick={() => setLog({})}><Plus size={14} /> Séance</Button>}>
        {logs.length === 0 ? <p className="rounded-2xl bg-cream px-4 py-3 text-sm text-muted">Aucune séance pour ce livre.</p> : (
          <ul className="divide-y divide-line/70 overflow-hidden rounded-3xl border border-line bg-paper">
            {logs.map((l) => (
              <li key={l.id}><button onClick={() => setLog({ log: l })} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-cream/60">
                <div className="min-w-0 flex-1"><p className="text-[14px] font-semibold text-ink">{shortDate(l.date)} · p. {l.startPage} → {l.endPage}</p>{l.notes && <p className="truncate text-[12.5px] italic text-muted">{l.notes}</p>}</div>
                <span className="text-[12px] text-muted">{l.minutes ? fmtDuration(l.minutes * 60) : ""}</span>
                <span className="font-display text-xl text-ink">{l.pages} p</span>
              </button></li>
            ))}
          </ul>
        )}
      </Section>

      <div className="mt-10 flex justify-center"><Button variant="ghost" className="text-[#A34C4C]" onClick={remove}><Trash2 size={16} /> Supprimer ce livre</Button></div>
      <BookSheet open={edit} onClose={() => setEdit(false)} book={book} />
      <ReadingLogSheet open={!!log} onClose={() => setLog(null)} log={log?.log} bookId={book.id} />
    </div>
  );
}

/** Journal de lecture : sauvegarde automatique à la saisie. */
function ReadingJournal({ book }: { book: Book }) {
  const [draft, setDraft] = useState({ summary: book.summary, favoriteCharacters: book.favoriteCharacters, learned: book.learned, review: book.review });
  const [quote, setQuote] = useState("");
  const [saved, setSaved] = useState(true);
  useEffect(() => { setDraft({ summary: book.summary, favoriteCharacters: book.favoriteCharacters, learned: book.learned, review: book.review }); }, [book.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (saved) return;
    const t = setTimeout(async () => {
      const cur = await db.books.get(book.id);
      if (cur) await db.books.put(touch({ ...cur, ...draft }));
      setSaved(true);
    }, 600);
    return () => clearTimeout(t);
  }, [draft, saved, book.id]);
  const set = (k: keyof typeof draft, v: string) => { setDraft((d) => ({ ...d, [k]: v })); setSaved(false); };
  const addQuote = async () => {
    if (!quote.trim()) return;
    await db.books.put(touch({ ...book, quotes: [...book.quotes, quote.trim()] }));
    setQuote("");
  };
  return (
    <Section eyebrow="Mes notes sur ce livre" title="Ce que j’en pense" action={<span className="text-[12px] font-medium text-muted">{saved ? "Enregistré ✓" : "Enregistrement…"}</span>}>
      <div className="paper space-y-4 p-5">
        <Field label="Résumé personnel"><Textarea value={draft.summary} onChange={(e) => set("summary", e.target.value)} placeholder="L’histoire, avec mes mots…" /></Field>
        <Field label="Personnages préférés"><Textarea value={draft.favoriteCharacters} onChange={(e) => set("favoriteCharacters", e.target.value)} className="min-h-[70px]" /></Field>
        <div>
          <p className="mb-2 text-[13px] font-semibold text-cocoa">Citations préférées</p>
          <ul className="space-y-2">
            {book.quotes.map((q, i) => (
              <li key={i} className="group relative rounded-2xl bg-blush/70 px-4 py-3 pr-10">
                <Quote size={14} className="mb-1 text-powder-deep" />
                <p className="font-display text-[1.15rem] italic leading-snug text-ink">{q}</p>
                <button onClick={() => db.books.put(touch({ ...book, quotes: book.quotes.filter((_, k) => k !== i) }))} className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-paper" aria-label="Retirer la citation"><X size={14} /></button>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex gap-2">
            <input className="field" value={quote} onChange={(e) => setQuote(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addQuote()} placeholder="Ajouter une citation…" />
            <Button size="icon" variant="soft" onClick={addQuote} aria-label="Ajouter"><Plus size={18} /></Button>
          </div>
        </div>
        <Field label="Ce que j’ai appris"><Textarea value={draft.learned} onChange={(e) => set("learned", e.target.value)} className="min-h-[70px]" /></Field>
        <Field label="Mon avis"><Textarea value={draft.review} onChange={(e) => set("review", e.target.value)} /></Field>
        <Field label="Photos (facultatif)"><PhotoStrip ids={book.photoIds} onChange={(ids) => db.books.put(touch({ ...book, photoIds: ids }))} /></Field>
      </div>
    </Section>
  );
}
