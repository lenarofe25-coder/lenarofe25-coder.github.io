"use client";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { addDays, addMonths, addWeeks, addYears, endOfMonth, getISODay, startOfMonth } from "date-fns";
import { useAppData, type AppData } from "@/lib/data";
import { cap, daysIn, fmt, fmtDuration, fromKey, longDate, MONTHS, rangeFor, toKey, todayKey, WEEKDAYS, isoDay } from "@/lib/dates";
import { dayIndex, type DayInfo } from "@/lib/stats";
import { useMediaUrl } from "@/lib/media";
import { DayPlan, HabitChecklist, SessionList, dayTasks } from "@/components/day";
import { Loading, PageHeader, Section } from "@/components/ui/layout";
import { Segmented, MoodFace } from "@/components/ui/fields";
import { Button, IconButton } from "@/components/ui/button";
import { SessionSheet } from "@/components/forms/planner";
import { ActivityIcon } from "@/components/glyphs";
import { cn } from "@/lib/cn";

type View = "year" | "month" | "week" | "day";

export default function CalendarPage() {
  return <Suspense fallback={<Loading />}><Calendar /></Suspense>;
}

function Calendar() {
  const data = useAppData();
  const params = useSearchParams();
  const router = useRouter();
  const view = (params.get("v") as View) || "month";
  const yearOf = data?.profile.year ?? Number(todayKey().slice(0, 4));
  // vue annuelle : par défaut l'année suivie (2027), même si on la prépare en avance
  const anchor = params.get("d") || (view === "year" && !todayKey().startsWith(String(yearOf)) ? `${yearOf}-01-01` : todayKey());
  const go = (v: View, d: string) => router.replace(`/calendar/?v=${v}&d=${d}`, { scroll: false });
  const index = useMemo(() => (data ? dayIndex(data) : new Map<string, DayInfo>()), [data]);
  if (!data) return <Loading />;

  const step = (dir: 1 | -1) => {
    const d = fromKey(anchor);
    const next = view === "year" ? addYears(d, dir) : view === "month" ? addMonths(d, dir) : view === "week" ? addWeeks(d, dir) : addDays(d, dir);
    go(view, toKey(next));
  };
  const title = view === "year" ? fmt(anchor, "yyyy") : view === "month" ? cap(fmt(anchor, "MMMM yyyy")) : view === "week"
    ? `${fmt(rangeFor("week", anchor).from, "d MMM")} – ${fmt(rangeFor("week", anchor).to, "d MMM")}` : cap(fmt(anchor, "EEEE d MMMM"));

  return (
    <div>
      <PageHeader eyebrow="Calendar" title={<>Mon calendrier <em className="text-[var(--accent-deep)]">{data.profile.year}</em></>} />
      <Segmented value={view} onChange={(v) => go(v, anchor)} options={[{ value: "year", label: "Année" }, { value: "month", label: "Mois" }, { value: "week", label: "Semaine" }, { value: "day", label: "Jour" }]} />
      <div className="mt-5 flex items-center gap-2">
        <IconButton label="Précédent" onClick={() => step(-1)}><ChevronLeft size={20} /></IconButton>
        <h2 className="flex-1 text-center font-display text-[1.7rem] font-medium text-ink">{title}</h2>
        <IconButton label="Suivant" onClick={() => step(1)}><ChevronRight size={20} /></IconButton>
      </div>
      <div className="mb-4 flex justify-center">
        <button onClick={() => go(view, todayKey())} className="text-[13px] font-semibold text-[var(--accent-ink)]">Aujourd’hui</button>
      </div>
      <motion.div key={view + anchor} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
        {view === "year" && <YearView data={data} index={index} year={fromKey(anchor).getFullYear()} onPick={(d) => go("day", d)} />}
        {view === "month" && <MonthView data={data} index={index} anchor={anchor} onPick={(d) => go("day", d)} />}
        {view === "week" && <WeekView data={data} index={index} anchor={anchor} onPick={(d) => go("day", d)} />}
        {view === "day" && <DayView data={data} date={anchor} />}
      </motion.div>
      <ActivityLegend data={data} />
    </div>
  );
}

function ActivityLegend({ data }: { data: AppData }) {
  return (
    <div className="mt-6 flex flex-wrap justify-center gap-x-4 gap-y-2">
      {data.activities.filter((a) => !a.archived).map((a) => (
        <span key={a.id} className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-cocoa"><span className="h-3 w-3 rounded-full" style={{ background: a.color }} />{a.name.replace(/^My /, "")}</span>
      ))}
    </div>
  );
}

const color = (data: AppData, id?: string) => data.activities.find((a) => a.id === id)?.color ?? "#EADFD3";

/* ---------------- Année : heatmap ---------------- */
function YearView({ data, index, year, onPick }: { data: AppData; index: Map<string, DayInfo>; year: number; onPick: (d: string) => void }) {
  const [mode, setMode] = useState<"activity" | "intensity">("activity");
  const days = daysIn({ from: `${year}-01-01`, to: `${year}-12-31` });
  const max = Math.max(3600, ...days.map((d) => index.get(d)?.seconds ?? 0));
  const today = todayKey();
  const activeDays = days.filter((d) => (index.get(d)?.seconds ?? 0) > 0).length;
  const firstPad = isoDay(days[0]) - 1;
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const idx = days.indexOf(today);
    const col = idx >= 0 ? Math.floor((idx + firstPad) / 7) : 0;
    el.scrollLeft = Math.max(0, col * 16 - el.clientWidth / 2);
  }, [year]); // eslint-disable-line react-hooks/exhaustive-deps
  const cell = (d: string) => {
    const info = index.get(d);
    if (!info?.seconds) return data.profile.restDays.includes(isoDay(d)) ? "#F1EBE3" : "#F6EFE6";
    if (mode === "activity") return color(data, info.activities[0]);
    const t = info.seconds / max;
    return t > 0.75 ? "#B97389" : t > 0.5 ? "#CC8FA2" : t > 0.25 ? "#DCAEBB" : "#EED3DA";
  };
  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-sm text-muted"><strong className="text-ink">{activeDays}</strong> jour{activeDays > 1 ? "s" : ""} actif{activeDays > 1 ? "s" : ""}</p>
        <Segmented size="sm" className="w-56" value={mode} onChange={setMode} options={[{ value: "activity", label: "Activités" }, { value: "intensity", label: "Intensité" }]} />
      </div>
      {/* heatmap façon tracker : colonnes = semaines */}
      <div ref={scroller} className="paper overflow-x-auto p-4 no-scrollbar">
        <div className="grid w-max grid-flow-col grid-rows-7 gap-[3px]">
          {Array.from({ length: firstPad }, (_, i) => <span key={`p${i}`} className="h-[13px] w-[13px]" />)}
          {days.map((d) => (
            <button key={d} onClick={() => onPick(d)} title={`${longDate(d)} · ${fmtDuration(index.get(d)?.seconds ?? 0)}`} aria-label={`${longDate(d)}, ${fmtDuration(index.get(d)?.seconds ?? 0)}`}
              className={cn("h-[13px] w-[13px] rounded-[4px] transition-transform hover:scale-125", d === today && "ring-2 ring-cocoa ring-offset-1 ring-offset-paper")} style={{ background: cell(d) }} />
          ))}
        </div>
        <div className="mt-2 flex w-max gap-[3px] text-[10px] font-semibold text-muted">
          {MONTHS.map((m, i) => <span key={m} style={{ width: `${(daysIn(rangeFor("month", `${year}-${String(i + 1).padStart(2, "0")}-01`)).length / 7) * 16}px` }}>{m.slice(0, 3)}</span>)}
        </div>
      </div>
      {mode === "intensity" && (
        <div className="mt-3 flex items-center justify-end gap-1.5 text-[11px] text-muted">Moins {["#F6EFE6", "#EED3DA", "#DCAEBB", "#CC8FA2", "#B97389"].map((c) => <span key={c} className="h-3 w-3 rounded-[3px]" style={{ background: c }} />)} Plus</div>
      )}
      {/* 12 mini-mois */}
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {MONTHS.map((m, i) => {
          const first = new Date(year, i, 1);
          const md = daysIn({ from: toKey(first), to: toKey(endOfMonth(first)) });
          const secs = md.reduce((a, d) => a + (index.get(d)?.seconds ?? 0), 0);
          return (
            <div key={m} className="paper p-3">
              <div className="mb-2 flex items-baseline justify-between"><p className="font-display text-lg font-medium text-ink">{m}</p><p className="text-[11px] font-semibold text-muted">{secs ? fmtDuration(secs, { compact: true }) : ""}</p></div>
              <div className="grid grid-cols-7 gap-[3px]">
                {Array.from({ length: getISODay(first) - 1 }, (_, k) => <span key={k} />)}
                {md.map((d) => <button key={d} onClick={() => onPick(d)} aria-label={longDate(d)} className={cn("aspect-square rounded-full", d === today && "ring-1 ring-cocoa")} style={{ background: cell(d) }} />)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------- Mois ---------------- */
function MonthView({ data, index, anchor, onPick }: { data: AppData; index: Map<string, DayInfo>; anchor: string; onPick: (d: string) => void }) {
  const first = startOfMonth(fromKey(anchor));
  const days = daysIn({ from: toKey(first), to: toKey(endOfMonth(first)) });
  const today = todayKey();
  const total = days.reduce((a, d) => a + (index.get(d)?.seconds ?? 0), 0);
  return (
    <div>
      <div className="paper p-3 sm:p-5">
        <div className="mb-2 grid grid-cols-7 text-center text-[11px] font-semibold uppercase tracking-wider text-muted">{WEEKDAYS.map((w) => <span key={w.iso}>{w.letter}</span>)}</div>
        <div className="grid grid-cols-7 gap-1 sm:gap-2">
          {Array.from({ length: getISODay(first) - 1 }, (_, i) => <span key={i} />)}
          {days.map((d) => {
            const info = index.get(d);
            const rest = data.profile.restDays.includes(isoDay(d));
            const planned = data.tasks.filter((t) => t.date === d && t.status !== "postponed").length;
            return (
              <button key={d} onClick={() => onPick(d)} className={cn("tap relative flex aspect-[4/5] flex-col items-center rounded-2xl p-1 pt-1.5 sm:aspect-square", d === today ? "bg-cocoa text-cream" : rest ? "bg-cream/60" : "bg-cream hover:bg-beige")}>
                <span className={cn("text-[13px] font-semibold", d === today ? "text-cream" : d > today ? "text-muted" : "text-ink")}>{Number(d.slice(8))}</span>
                {info?.seconds ? (
                  <span className="mt-auto flex flex-wrap justify-center gap-[3px] pb-1">
                    {info.activities.slice(0, 4).map((id) => <span key={id} className="h-2 w-2 rounded-full sm:h-2.5 sm:w-2.5" style={{ background: color(data, id) }} />)}
                  </span>
                ) : planned && d >= today ? <span className="mt-auto mb-1 h-1 w-3 rounded-full bg-line" /> : null}
                {info?.mood ? <span className="absolute right-0.5 top-0.5 hidden sm:block"><MoodFace mood={info.mood} size={14} /></span> : null}
              </button>
            );
          })}
        </div>
      </div>
      <p className="mt-3 text-center text-sm text-muted">Temps investi ce mois : <strong className="text-ink">{fmtDuration(total)}</strong></p>
    </div>
  );
}

/* ---------------- Semaine ---------------- */
function WeekView({ data, index, anchor, onPick }: { data: AppData; index: Map<string, DayInfo>; anchor: string; onPick: (d: string) => void }) {
  const days = daysIn(rangeFor("week", anchor));
  const today = todayKey();
  return (
    <div className="space-y-2.5">
      {days.map((d) => {
        const tasks = dayTasks(data, d).filter((t) => t.status !== "postponed");
        const info = index.get(d);
        const rest = data.profile.restDays.includes(isoDay(d));
        return (
          <button key={d} onClick={() => onPick(d)} className={cn("tap paper flex w-full items-stretch gap-4 p-3.5 text-left", d === today && "ring-2 ring-[var(--accent)]")}>
            <div className="w-12 shrink-0 text-center">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">{WEEKDAYS[isoDay(d) - 1].short}</p>
              <p className="font-display text-3xl font-medium leading-none text-ink">{Number(d.slice(8))}</p>
            </div>
            <div className="min-w-0 flex-1">
              {tasks.length === 0 ? <p className="pt-1 text-sm text-muted">{rest ? "Repos complet ☁︎" : "Rien de prévu"}</p> : (
                <ul className="space-y-1">
                  {tasks.map((t) => {
                    const a = data.activities.find((x) => x.id === t.activityId);
                    return (
                      <li key={t.id} className="flex items-center gap-2 text-[14px]">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: a?.color ?? "#EADFD3" }} />
                        <span className={cn("truncate font-medium", t.status === "done" ? "text-muted line-through" : "text-ink")}>{t.title}</span>
                        <span className="ml-auto shrink-0 text-[12px] text-muted">{t.startTime ?? fmtDuration(t.duration * 60)}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
            {info?.seconds ? <div className="shrink-0 self-center text-right"><p className="font-display text-xl font-medium text-ink">{fmtDuration(info.seconds, { compact: true })}</p><p className="text-[11px] text-muted">réalisé</p></div> : null}
          </button>
        );
      })}
    </div>
  );
}

/* ---------------- Jour ---------------- */
function DayView({ data, date }: { data: AppData; date: string }) {
  const [adding, setAdding] = useState(false);
  const sessions = data.sessions.filter((s) => s.date === date);
  const total = sessions.reduce((a, s) => a + s.seconds, 0);
  const journal = data.journal.find((j) => j.date === date);
  const reading = data.readingLogs.filter((l) => l.date === date);
  const words = data.words.filter((w) => w.date === date);
  const knit = data.knitLogs.filter((l) => l.date === date);
  const study = data.studyLogs.filter((l) => l.date === date);
  const eng = [...data.listening.filter((l) => l.date === date).map((l) => `Écoute : ${l.title} (${l.minutes} min)`), ...data.speaking.filter((l) => l.date === date).map((l) => `Oral : ${l.topic}`), ...data.writing.filter((l) => l.date === date).map((l) => `Écrit : ${l.topic || "texte"} (${l.wordCount} mots)`), ...data.grammar.filter((l) => l.date === date).map((l) => `Grammaire : ${l.title}`)];
  const progress: { icon: string; text: string; color: string }[] = [
    ...reading.map((l) => ({ icon: "reading", color: "#DCAEBB", text: `${l.pages} pages de « ${data.books.find((b) => b.id === l.bookId)?.title ?? "livre"} »` })),
    ...(words.length ? [{ icon: "english", color: "#C7B7D8", text: `${words.length} mot${words.length > 1 ? "s" : ""} appris : ${words.slice(0, 5).map((w) => w.word).join(", ")}${words.length > 5 ? "…" : ""}` }] : []),
    ...eng.map((t) => ({ icon: "english", color: "#C7B7D8", text: t })),
    ...knit.map((l) => ({ icon: "knitting", color: "#A9B9A1", text: `${data.knitProjects.find((p) => p.id === l.projectId)?.name ?? "Projet"}${l.rows ? ` · ${l.rows} rangs` : ""}` })),
    ...study.map((l) => ({ icon: "study", color: "#E2C9A4", text: `${data.subjects.find((s) => s.id === l.subjectId)?.name ?? "Révisions"}${l.goal ? ` · ${l.goal}` : ""}` })),
  ];
  const photos = [...(journal?.photoIds ?? []), ...knit.map((k) => k.photoId).filter(Boolean) as string[]];
  return (
    <div>
      <div className="paper-tint flex items-center gap-4 p-5">
        <div className="flex-1">
          <p className="eyebrow">{longDate(date)}</p>
          <p className="mt-1 font-display text-4xl font-medium text-ink">{fmtDuration(total)}</p>
          <p className="text-[13px] text-muted">investis ce jour-là</p>
        </div>
        {journal?.mood ? <MoodFace mood={journal.mood} size={52} /> : null}
      </div>
      <div className="lg:grid lg:grid-cols-2 lg:gap-8">
        <div>
          <Section title="Tâches"><DayPlan data={data} date={date} /></Section>
          <Section title="Habitudes"><HabitChecklist data={data} date={date} /></Section>
        </div>
        <div>
          <Section title="Temps passé" action={date <= todayKey() ? <Button variant="soft" size="sm" onClick={() => setAdding(true)}><Plus size={14} /> Séance</Button> : undefined}>
            <SessionList data={data} sessions={sessions} />
          </Section>
          {progress.length > 0 && (
            <Section title="Progrès">
              <ul className="space-y-2">
                {progress.map((p, i) => (
                  <li key={i} className="flex items-center gap-3 rounded-2xl bg-paper px-3 py-2.5 text-[14px] text-ink">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full" style={{ background: p.color }}><ActivityIcon icon={p.icon} size={15} /></span>{p.text}
                  </li>
                ))}
              </ul>
            </Section>
          )}
          <Section title="Journal" action={<Link href={`/journal/?d=${date}`} className="text-[13px] font-semibold text-[var(--accent-ink)]">{journal ? "Ouvrir" : "Écrire"}</Link>}>
            {journal ? (
              <Link href={`/journal/?d=${date}`} className="paper block p-4">
                {journal.text && <p className="line-clamp-4 font-display text-lg leading-snug text-ink">{journal.text}</p>}
                {journal.highlights && <p className="mt-2 text-sm text-cocoa"><strong>Moments importants :</strong> {journal.highlights}</p>}
                {journal.proud && <p className="mt-1 text-sm text-cocoa"><strong>Fierté :</strong> {journal.proud}</p>}
              </Link>
            ) : <p className="rounded-2xl bg-cream px-4 py-3 text-sm text-muted">Pas d’entrée de journal ce jour-là.</p>}
          </Section>
          {photos.length > 0 && (
            <Section title="Photos">
              <div className="grid grid-cols-3 gap-2">{photos.map((id) => <Photo key={id} id={id} />)}</div>
            </Section>
          )}
        </div>
      </div>
      <SessionSheet open={adding} onClose={() => setAdding(false)} date={date} />
    </div>
  );
}

function Photo({ id }: { id: string }) {
  const url = useMediaUrl(id);
  // eslint-disable-next-line @next/next/no-img-element
  return <div className="aspect-square overflow-hidden rounded-2xl bg-beige">{url && <img src={url} alt="" className="h-full w-full object-cover" />}</div>;
}

