"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import { endOfMonth, getISODay, startOfMonth } from "date-fns";
import { useAppData } from "@/lib/data";
import { db, stamp, touch } from "@/lib/db";
import { addDaysKey, cap, daysIn, fmt, fromKey, longDate, toKey, todayKey, WEEKDAYS } from "@/lib/dates";
import { writtenReview } from "@/lib/stats";
import { useMediaUrl } from "@/lib/media";
import type { JournalEntry } from "@/lib/types";
import { Loading, PageHeader, Section } from "@/components/ui/layout";
import { Field, MoodFace, MoodPicker, PhotoStrip, Textarea } from "@/components/ui/fields";
import { Button, IconButton } from "@/components/ui/button";
import { useFeedback } from "@/components/ui/feedback";
import { cn } from "@/lib/cn";

export default function JournalPage() {
  return <Suspense fallback={<Loading />}><Journal /></Suspense>;
}

type Draft = Omit<JournalEntry, "id" | "createdAt" | "updatedAt" | "date">;
const EMPTY: Draft = { mood: 0, text: "", photoIds: [], highlights: "", gratitude: "", proud: "", difficulties: "", learned: "", tomorrow: "" };
const PROMPTS: { key: keyof Draft; label: string; ph: string }[] = [
  { key: "highlights", label: "Moments importants", ph: "Ce qui a marqué ma journée…" },
  { key: "gratitude", label: "Gratitude", ph: "Trois choses pour lesquelles je dis merci…" },
  { key: "proud", label: "Fiertés du jour", ph: "Je suis fière de…" },
  { key: "difficulties", label: "Difficultés", ph: "Ce qui a été plus dur…" },
  { key: "learned", label: "Ce que j’ai appris", ph: "Aujourd’hui j’ai découvert…" },
  { key: "tomorrow", label: "Objectifs pour demain", ph: "Demain, je veux…" },
];

function Journal() {
  const data = useAppData();
  const params = useSearchParams();
  const router = useRouter();
  const { confirm, toast } = useFeedback();
  const date = params.get("d") || todayKey();
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");
  const loaded = useRef<string | null>(null);
  const entry = data?.journal.find((j) => j.date === date);

  useEffect(() => {
    if (!data || loaded.current === date) return;
    loaded.current = date;
    const e = data.journal.find((j) => j.date === date);
    setDraft(e ? { mood: e.mood, text: e.text, photoIds: e.photoIds, highlights: e.highlights, gratitude: e.gratitude, proud: e.proud, difficulties: e.difficulties, learned: e.learned, tomorrow: e.tomorrow } : EMPTY);
    setStatus("idle");
  }, [data, date]);

  // sauvegarde automatique
  useEffect(() => {
    if (status !== "saving") return;
    const t = setTimeout(async () => {
      const cur = await db.journal.where("date").equals(date).first();
      const empty = !draft.mood && !draft.photoIds.length && PROMPTS.every((p) => !String(draft[p.key]).trim()) && !draft.text.trim();
      if (cur) await db.journal.put(touch({ ...cur, ...draft }));
      else if (!empty) await db.journal.add(stamp({ ...draft, date }) as JournalEntry);
      setStatus("saved");
    }, 500);
    return () => clearTimeout(t);
  }, [draft, status, date]);

  if (!data) return <Loading />;
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => { setDraft((d) => ({ ...d, [k]: v })); setStatus("saving"); };
  const goto = (d: string) => router.replace(`/journal/?d=${d}`, { scroll: false });
  const review = writtenReview(data, { from: date, to: date }, "aujourd’hui");

  return (
    <div>
      <PageHeader back="/activities/" eyebrow="Journal personnel" title={<>Cher <em className="text-[var(--accent-deep)]">journal</em></>} />
      <div className="mb-4 flex items-center gap-2">
        <IconButton label="Jour précédent" onClick={() => goto(addDaysKey(date, -1))}><ChevronLeft size={20} /></IconButton>
        <p className="flex-1 text-center font-display text-xl font-medium text-ink">{longDate(date)}</p>
        <IconButton label="Jour suivant" disabled={date >= todayKey()} onClick={() => goto(addDaysKey(date, 1))}><ChevronRight size={20} /></IconButton>
      </div>
      <div className="lg:grid lg:grid-cols-[1fr_20rem] lg:gap-8">
        <div className="space-y-5">
          <section className="paper p-5">
            <p className="mb-3 text-[13px] font-semibold text-cocoa">Mon humeur</p>
            <MoodPicker value={draft.mood} onChange={(v) => set("mood", v)} />
          </section>
          <section className="paper relative overflow-hidden p-5">
            <div className="pointer-events-none absolute inset-0 opacity-60" style={{ backgroundImage: "repeating-linear-gradient(transparent 0 31px, #F1E6DA 31px 32px)", backgroundPositionY: "52px" }} />
            <p className="relative mb-2 text-[13px] font-semibold text-cocoa">Ma journée</p>
            <textarea value={draft.text} onChange={(e) => set("text", e.target.value)} placeholder="Raconte ta journée…" className="relative min-h-[220px] w-full resize-y bg-transparent font-display text-[1.3rem] leading-8 text-ink outline-none placeholder:text-[#C9B9A9]" />
          </section>
          <section className="paper space-y-4 p-5">
            {PROMPTS.map((p) => <Field key={p.key} label={p.label}><Textarea value={String(draft[p.key])} onChange={(e) => set(p.key, e.target.value as never)} placeholder={p.ph} className="min-h-[72px]" /></Field>)}
            <Field label="Photos"><PhotoStrip ids={draft.photoIds} onChange={(ids) => set("photoIds", ids)} /></Field>
          </section>
          <div className="flex items-center justify-between px-1">
            <p className="text-[12px] text-muted">{status === "saving" ? "Enregistrement…" : status === "saved" ? "Enregistré automatiquement ✓" : entry ? "Entrée enregistrée" : "Rien d’écrit pour ce jour"}</p>
            {entry && <Button variant="ghost" size="sm" className="text-[#A34C4C]" onClick={async () => {
              if (await confirm({ title: "Effacer cette entrée ?", message: "Le texte et les réponses de ce jour seront supprimés.", confirm: "Effacer", danger: true })) {
                await db.journal.delete(entry.id); loaded.current = null; setDraft(EMPTY); setStatus("idle"); toast("Entrée effacée");
              }
            }}><Trash2 size={14} /> Effacer</Button>}
          </div>
        </div>
        <aside className="mt-6 space-y-5 lg:mt-0">
          {review && <div className="paper-tint p-4"><p className="eyebrow mb-1">Ce jour-là</p><p className="font-display text-[1.15rem] leading-snug text-ink">{review}</p></div>}
          <Section title="Calendrier des souvenirs" className="mt-0"><MemoryCalendar data={data} selected={date} onPick={goto} /></Section>
        </aside>
      </div>
    </div>
  );
}

function MemoryCalendar({ data, selected, onPick }: { data: NonNullable<ReturnType<typeof useAppData>>; selected: string; onPick: (d: string) => void }) {
  const [month, setMonth] = useState(selected.slice(0, 7) + "-01");
  useEffect(() => setMonth(selected.slice(0, 7) + "-01"), [selected]);
  const first = startOfMonth(fromKey(month));
  const days = daysIn({ from: toKey(first), to: toKey(endOfMonth(first)) });
  const byDate = new Map(data.journal.map((j) => [j.date, j]));
  const today = todayKey();
  const count = days.filter((d) => byDate.has(d)).length;
  return (
    <div className="paper p-4">
      <div className="mb-3 flex items-center">
        <IconButton label="Mois précédent" onClick={() => setMonth(toKey(new Date(first.getFullYear(), first.getMonth() - 1, 1)))}><ChevronLeft size={18} /></IconButton>
        <p className="flex-1 text-center font-display text-lg text-ink">{cap(fmt(month, "MMMM yyyy"))}</p>
        <IconButton label="Mois suivant" onClick={() => setMonth(toKey(new Date(first.getFullYear(), first.getMonth() + 1, 1)))}><ChevronRight size={18} /></IconButton>
      </div>
      <div className="mb-1 grid grid-cols-7 text-center text-[10.5px] font-semibold text-muted">{WEEKDAYS.map((w) => <span key={w.iso}>{w.letter}</span>)}</div>
      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: getISODay(first) - 1 }, (_, i) => <span key={i} />)}
        {days.map((d) => {
          const j = byDate.get(d);
          return (
            <button key={d} disabled={d > today} onClick={() => onPick(d)} className={cn("relative grid aspect-square place-items-center overflow-hidden rounded-xl text-[12px] font-semibold disabled:opacity-30", d === selected ? "ring-2 ring-cocoa" : "", j ? "text-ink" : "bg-cream text-muted")}>
              {j?.photoIds[0] ? <MemoryThumb id={j.photoIds[0]} /> : j?.mood ? <MoodFace mood={j.mood} size={26} /> : j ? <span className="h-full w-full bg-blush" /> : null}
              <span className={cn("absolute", j?.photoIds[0] ? "bottom-0.5 right-1 text-[10px] text-paper drop-shadow" : j ? "sr-only" : "")}>{Number(d.slice(8))}</span>
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-center text-[12px] text-muted">{count} souvenir{count > 1 ? "s" : ""} ce mois-ci</p>
    </div>
  );
}

function MemoryThumb({ id }: { id: string }) {
  const url = useMediaUrl(id);
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img src={url} alt="" className="absolute inset-0 h-full w-full object-cover" /> : null;
}
