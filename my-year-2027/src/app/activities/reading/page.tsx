"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { motion } from "motion/react";
import { BookPlus, Play, Plus, Star } from "lucide-react";
import { useAppData, type AppData } from "@/lib/data";
import { fmtDuration, fmtHours, MONTHS, rangeFor, shortDate, todayKey, yearProgress } from "@/lib/dates";
import { bookProgress, readingStats } from "@/lib/stats";
import { ACTIVITY_IDS } from "@/lib/seed";
import type { Book, BookStatus, ReadingLog } from "@/lib/types";
import { BookSheet, BOOK_STATUS, ReadingLogSheet } from "@/components/forms/reading";
import { BookCover } from "@/components/book-cover";
import { EmptyState, Loading, PageHeader, Tabs } from "@/components/ui/layout";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/fields";
import { ProgressBar, Ring } from "@/components/ui/progress";
import { useTimerControls } from "@/components/timer";
import { Card, Metric } from "@/components/stats-blocks";
import { SimpleBars } from "@/components/charts";

type Tab = "library" | "gallery" | "sessions" | "stats";

export default function ReadingPage() {
  return <Suspense fallback={<Loading />}><Reading /></Suspense>;
}

function Reading() {
  const data = useAppData();
  const params = useSearchParams();
  const router = useRouter();
  const tab = (params.get("tab") as Tab) || "library";
  const [newBook, setNewBook] = useState(false);
  const [logOpen, setLogOpen] = useState<{ log?: ReadingLog } | null>(null);
  const { start } = useTimerControls();
  if (!data) return <Loading />;
  const reading = data.books.filter((b) => b.status === "reading");
  return (
    <div>
      <PageHeader back="/activities/" eyebrow="Activité 1" title={<>Mes <em className="text-powder-deep">lectures</em></>} subtitle="Les livres que je lis, que j’ai lus et que je veux lire."
        action={<Button size="icon" variant="accent" aria-label="Ajouter un livre" onClick={() => setNewBook(true)}><BookPlus size={20} /></Button>} />

      {reading.length > 0 && (
        <div className="-mx-5 mb-6 flex gap-3 overflow-x-auto px-5 pb-2 no-scrollbar">
          {reading.map((b) => {
            const p = bookProgress(data, b.id);
            return (
              <div key={b.id} className="paper-tint flex w-[19rem] shrink-0 gap-4 p-4">
                <Link href={`/activities/reading/book/?id=${b.id}`} className="w-20 shrink-0"><BookCover book={b} /></Link>
                <div className="flex min-w-0 flex-1 flex-col">
                  <p className="eyebrow">En cours</p>
                  <Link href={`/activities/reading/book/?id=${b.id}`} className="mt-0.5 line-clamp-2 font-display text-xl font-medium leading-tight text-ink">{b.title}</Link>
                  <div className="mt-auto">
                    <div className="mb-1 flex justify-between text-[12px] text-muted"><span>p. {p.current}{p.total ? ` / ${p.total}` : ""}</span><span className="font-semibold text-ink">{Math.round(p.pct)} %</span></div>
                    <ProgressBar value={p.pct} color="#D9688F" height={6} />
                    <div className="mt-3 flex gap-2">
                      <Button size="sm" variant="primary" onClick={() => start({ activityId: ACTIVITY_IDS.reading, label: `Lecture · ${b.title}`, refType: "book", refId: b.id })}><Play size={13} fill="currentColor" /> Lire</Button>
                      <Button size="sm" variant="outline" onClick={() => setLogOpen({})}><Plus size={14} /> Pages</Button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Tabs value={tab} onChange={(t) => router.replace(`/activities/reading/?tab=${t}`, { scroll: false })} items={[
        { value: "library", label: "Bibliothèque", count: data.books.length },
        { value: "gallery", label: "Galerie" },
        { value: "sessions", label: "Séances", count: data.readingLogs.length },
        { value: "stats", label: "Statistiques" },
      ]} />
      <div className="mt-5">
        {tab === "library" && <Library data={data} onAdd={() => setNewBook(true)} />}
        {tab === "gallery" && <Gallery data={data} />}
        {tab === "sessions" && <Sessions data={data} onAdd={() => setLogOpen({})} onEdit={(log) => setLogOpen({ log })} />}
        {tab === "stats" && <ReadingStats data={data} />}
      </div>
      <BookSheet open={newBook} onClose={() => setNewBook(false)} onSaved={(b) => router.push(`/activities/reading/book/?id=${b.id}`)} />
      <ReadingLogSheet open={!!logOpen} onClose={() => setLogOpen(null)} log={logOpen?.log} bookId={reading[0]?.id} />
    </div>
  );
}

function Library({ data, onAdd }: { data: AppData; onAdd: () => void }) {
  const [filter, setFilter] = useState<BookStatus | "all">("all");
  const books = data.books.filter((b) => filter === "all" || b.status === filter).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  if (!data.books.length) return <EmptyState illustration="books" title="Ta bibliothèque est vide" text="Ajoute les livres que tu lis, que tu veux lire ou que tu as aimés." action={<Button onClick={onAdd}><Plus size={16} /> Ajouter un livre</Button>} />;
  return (
    <>
      <div className="-mx-5 mb-5 flex gap-2 overflow-x-auto px-5 no-scrollbar">
        <Chip active={filter === "all"} onClick={() => setFilter("all")}>Tous</Chip>
        {(Object.keys(BOOK_STATUS) as BookStatus[]).map((s) => <Chip key={s} active={filter === s} onClick={() => setFilter(s)} color="#DCAEBB">{BOOK_STATUS[s]} · {data.books.filter((b) => b.status === s).length}</Chip>)}
      </div>
      {books.length === 0 ? <p className="py-8 text-center text-sm text-muted">Aucun livre dans cette catégorie.</p> : (
        <div className="grid grid-cols-3 gap-x-4 gap-y-6 sm:grid-cols-4 lg:grid-cols-6">
          {books.map((b, i) => {
            const p = bookProgress(data, b.id);
            return (
              <motion.div key={b.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 12) * 0.03 }}>
                <Link href={`/activities/reading/book/?id=${b.id}`} className="tap block">
                  <BookCover book={b} />
                  <p className="mt-2 line-clamp-2 text-[13px] font-semibold leading-tight text-ink">{b.title}</p>
                  <p className="truncate text-[11.5px] text-muted">{b.author}</p>
                  {b.status === "reading" && <ProgressBar value={p.pct} color="#D9688F" height={4} className="mt-1.5" />}
                  {b.status === "finished" && b.rating > 0 && <p className="mt-1 flex gap-0.5">{Array.from({ length: b.rating }, (_, k) => <Star key={k} size={10} className="fill-powder text-powder-deep" />)}</p>}
                </Link>
              </motion.div>
            );
          })}
        </div>
      )}
    </>
  );
}

/** Galerie des livres terminés : étagère par mois. */
function Gallery({ data }: { data: AppData }) {
  const finished = data.books.filter((b) => b.status === "finished").sort((a, b) => (b.endDate ?? "").localeCompare(a.endDate ?? ""));
  if (!finished.length) return <EmptyState illustration="books" title="Ta galerie t’attend" text="Chaque livre terminé viendra se ranger ici, sur ton étagère de l’année." />;
  const groups = new Map<string, Book[]>();
  for (const b of finished) { const k = (b.endDate ?? "").slice(0, 7) || "—"; groups.set(k, [...(groups.get(k) ?? []), b]); }
  return (
    <div className="space-y-8">
      {[...groups.entries()].map(([k, books]) => (
        <div key={k}>
          <p className="mb-3 font-display text-2xl font-medium italic text-ink">{k === "—" ? "Sans date" : `${MONTHS[Number(k.slice(5)) - 1]} ${k.slice(0, 4)}`}</p>
          <div className="relative">
            <div className="flex flex-wrap items-end gap-4 px-2 pb-3">
              {books.map((b, i) => (
                <motion.div key={b.id} initial={{ opacity: 0, rotate: 0 }} animate={{ opacity: 1, rotate: i % 3 === 1 ? -2 : i % 3 === 2 ? 1.5 : 0 }} whileHover={{ y: -6, rotate: 0 }} className="w-[5.5rem] sm:w-28">
                  <Link href={`/activities/reading/book/?id=${b.id}`}><BookCover book={b} /></Link>
                </motion.div>
              ))}
            </div>
            <div className="h-2.5 rounded-full bg-gradient-to-b from-[#E6D7C6] to-[#D3BFA9] shadow-[0_6px_10px_-6px_rgb(112_93_76/.6)]" />
          </div>
        </div>
      ))}
    </div>
  );
}

function Sessions({ data, onAdd, onEdit }: { data: AppData; onAdd: () => void; onEdit: (l: ReadingLog) => void }) {
  const logs = [...data.readingLogs].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  return (
    <>
      <Button variant="soft" className="mb-4 w-full" onClick={onAdd}><Plus size={16} /> Nouvelle séance de lecture</Button>
      {logs.length === 0 ? <EmptyState compact illustration="cup" title="Aucune séance" text="Note tes pages lues après chaque séance, ou lance un chrono depuis un livre." /> : (
        <ul className="space-y-2">
          {logs.map((l) => {
            const b = data.books.find((x) => x.id === l.bookId);
            return (
              <li key={l.id}>
                <button onClick={() => onEdit(l)} className="paper flex w-full items-center gap-3 p-3 text-left">
                  {b && <div className="w-10 shrink-0"><BookCover book={b} className="rounded-md" /></div>}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-semibold text-ink">{b?.title ?? "Livre supprimé"}</p>
                    <p className="text-[12px] text-muted">{shortDate(l.date)} · p. {l.startPage} → {l.endPage}{l.minutes ? ` · ${fmtDuration(l.minutes * 60)}` : ""}</p>
                    {l.notes && <p className="mt-0.5 line-clamp-1 text-[12.5px] italic text-cocoa">{l.notes}</p>}
                  </div>
                  <p className="font-display text-2xl font-medium text-ink">{l.pages}<span className="ml-0.5 text-xs font-sans text-muted">p</span></p>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

function ReadingStats({ data }: { data: AppData }) {
  const year = data.profile.year;
  const r = rangeFor("year", `${year}-01-01`);
  const s = readingStats(data, r);
  const all = readingStats(data, { from: "1900-01-01", to: "2999-12-31" });
  const yp = yearProgress(year);
  const monthsElapsed = yp.before ? 0 : Math.max(1, Math.ceil((yp.day / yp.total) * 12));
  const goal = data.profile.goals.books;
  const perMonth = MONTHS.map((m, i) => ({ label: m.slice(0, 1), value: data.readingLogs.filter((l) => l.date.startsWith(`${year}-${String(i + 1).padStart(2, "0")}`)).reduce((a, l) => a + l.pages, 0) }));
  if (!data.books.length && !data.readingLogs.length) return <EmptyState illustration="chart" title="Pas encore de statistiques" text="Elles se calculeront à partir de tes livres et de tes séances." />;
  return (
    <div className="space-y-4">
      <Card eyebrow={`Objectif ${year}`} title={`${s.finished.length} livre${s.finished.length > 1 ? "s" : ""} sur ${goal}`}>
        <div className="flex items-center gap-5">
          <Ring value={goal ? (s.finished.length / goal) * 100 : 0} color="#D9688F" size={96}><p className="font-display text-2xl text-ink">{goal ? Math.round((s.finished.length / goal) * 100) : 0}%</p></Ring>
          <p className="text-sm leading-relaxed text-muted">{s.finished.length >= goal ? "Objectif atteint ! Tout ce qui suit est du bonus." : `Encore ${goal - s.finished.length} livre${goal - s.finished.length > 1 ? "s" : ""} pour atteindre ton objectif.`}</p>
        </div>
      </Card>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Metric label="Livres terminés" value={s.finished.length} tint="#FBF0F2" />
        <Metric label="Livres commencés" value={s.started.length} tint="#FBF0F2" />
        <Metric label="Abandonnés" value={s.abandoned.length} tint="#F4EBDD" />
        <Metric label="Pages lues" value={s.pages.toLocaleString("fr-FR")} tint="#F4EBDD" />
        <Metric label="Temps de lecture" value={fmtHours(s.seconds)} tint="#FAF7F2" />
        <Metric label="Pages / séance" value={s.avgPages} tint="#FAF7F2" />
        <Metric label="Livres / mois" value={monthsElapsed ? (s.finished.length / monthsElapsed).toFixed(1).replace(".", ",") : "—"} tint="#FAF7F2" />
        <Metric label="Séances" value={s.sessions} tint="#FAF7F2" />
      </div>
      <Card eyebrow={String(year)} title="Pages lues par mois">
        <SimpleBars data={perMonth} color="#D9688F" name="Pages" />
      </Card>
      <Card eyebrow="Tous les livres en cours et terminés" title="Répartition par genre">
        {all.genres.length ? (
          <ul className="space-y-3">
            {all.genres.map((g) => (
              <li key={g.name}>
                <div className="mb-1 flex justify-between text-[13px]"><span className="font-semibold text-cocoa">{g.name}</span><span className="font-semibold text-ink">{g.value}</span></div>
                <ProgressBar value={(g.value / all.genres[0].value) * 100} color="#D9688F" height={6} />
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-muted">Ajoute un genre à tes livres pour voir la répartition.</p>}
      </Card>
      <p className="text-center text-xs text-muted">Aujourd’hui : {data.readingLogs.filter((l) => l.date === todayKey()).reduce((a, l) => a + l.pages, 0)} pages lues.</p>
    </div>
  );
}
