"use client";
import { TrendingDown, TrendingUp, Minus } from "lucide-react";
import type { ReactNode } from "react";
import type { AppData } from "@/lib/data";
import { fmtDuration, fmtHours, MONTHS, WEEKDAYS, type Range } from "@/lib/dates";
import { bestPeriods, englishStats, knitStats, readingStats, studyStats, timeByActivity, yearNumbers, sessionsIn, sumSeconds } from "@/lib/stats";
import { monthlyHabitRates } from "@/lib/habits";
import { chartColor } from "@/lib/colors";
import { Donut, Legend, SimpleBars, StackedBars, type SeriesDef } from "./charts";
import { ProgressBar } from "./ui/progress";
import { ActivityIcon } from "./glyphs";
import { cn } from "@/lib/cn";

export function Delta({ now, before, format = (v: number) => String(v), unit = "" }: { now: number; before: number; format?: (v: number) => string; unit?: string }) {
  if (!before && !now) return null;
  const diff = now - before;
  const Icon = diff > 0 ? TrendingUp : diff < 0 ? TrendingDown : Minus;
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] font-semibold", diff > 0 ? "bg-[#E4ECDF] text-[#4E6A46]" : diff < 0 ? "bg-[#F3E3E3] text-[#93504F]" : "bg-beige text-cocoa")}>
      <Icon size={12} />{diff > 0 ? "+" : diff < 0 ? "−" : ""}{format(Math.abs(diff))}{unit}
    </span>
  );
}

export function Card({ title, eyebrow, children, className, action }: { title?: ReactNode; eyebrow?: ReactNode; children: ReactNode; className?: string; action?: ReactNode }) {
  return (
    <section className={cn("paper p-5", className)}>
      {(title || eyebrow) && (
        <div className="mb-4 flex items-start justify-between gap-2">
          <div>{eyebrow && <p className="eyebrow mb-0.5">{eyebrow}</p>}{title && <h3 className="font-display text-[1.45rem] font-medium leading-tight text-ink">{title}</h3>}</div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Metric({ label, value, delta, tint }: { label: string; value: ReactNode; delta?: ReactNode; tint?: string }) {
  return (
    <div className="rounded-[1.4rem] p-4" style={{ background: tint ?? "#FAF7F2" }}>
      <p className="text-[12px] font-semibold text-cocoa">{label}</p>
      <p className="mt-1 font-display text-[2rem] font-medium leading-none tabular-nums text-ink">{value}</p>
      {delta && <div className="mt-1.5">{delta}</div>}
    </div>
  );
}

export function TimeDistribution({ data, range }: { data: AppData; range: Range }) {
  const rows = timeByActivity(data, range).filter((r) => r.seconds > 0);
  const total = rows.reduce((a, r) => a + r.seconds, 0);
  const sessions = sessionsIn(data, range);
  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row">
      <Donut size={176} data={rows.map((r) => ({ name: r.activity.name, value: r.seconds, color: chartColor(r.activity) }))}
        center={<div><p className="font-display text-[1.7rem] font-medium leading-none text-ink">{fmtDuration(total, { compact: true })}</p><p className="mt-1 text-[11px] font-semibold uppercase tracking-widest text-muted">total</p></div>} />
      <ul className="w-full flex-1 space-y-3">
        {rows.map(({ activity, seconds }) => {
          const n = sessions.filter((s) => s.activityId === activity.id).length;
          return (
            <li key={activity.id}>
              <div className="mb-1 flex items-center gap-2 text-[13px]">
                <span className="grid h-7 w-7 place-items-center rounded-full text-ink" style={{ background: activity.color }}><ActivityIcon icon={activity.icon} size={14} /></span>
                <span className="flex-1 font-semibold text-cocoa">{activity.name}</span>
                <span className="font-semibold tabular-nums text-ink">{fmtDuration(seconds)}</span>
                <span className="w-10 text-right text-[12px] tabular-nums text-muted">{Math.round((seconds / total) * 100)}%</span>
              </div>
              <ProgressBar value={(seconds / total) * 100} color={chartColor(activity)} height={5} />
              <p className="mt-1 text-[11.5px] text-muted">{n} séance{n > 1 ? "s" : ""} · moyenne {fmtDuration(seconds / Math.max(1, n))}</p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function seriesFor(data: AppData): SeriesDef[] {
  return data.activities.map((a) => ({ key: a.id, name: a.name, color: chartColor(a) }));
}

export function TimeBars({ data, rows, height }: { data: AppData; rows: Record<string, number | string>[]; height?: number }) {
  const series = seriesFor(data);
  const shown = series.filter((s) => rows.some((r) => Number(r[s.key]) > 0));
  return (
    <>
      <StackedBars data={rows} series={series} height={height} labelFormat={(l, p) => (p?.key && String(p.key).length === 10 ? new Date(String(p.key) + "T12:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }) : MONTHS.find((m) => m.startsWith(l)) ?? l)} />
      {shown.length > 1 && <div className="mt-3"><Legend items={shown} /></div>}
    </>
  );
}

/** Bilan annuel complet MY YEAR. */
export function YearReport({ data, year, range }: { data: AppData; year: number; range: Range }) {
  const nums = yearNumbers(data, year);
  const goals = data.profile.goals;
  const read = readingStats(data, range), eng = englishStats(data, range), knit = knitStats(data, range), study = studyStats(data, range);
  const best = bestPeriods(data, year);
  const habitRates = monthlyHabitRates(data.habits.filter((h) => !h.archived), data.habitLogs, data.profile.restDays, year);
  const goalRows = [
    { label: "Livres terminés", now: nums.booksFinished, goal: goals.books, color: chartColor({ kind: "reading", color: "" }) },
    { label: "Pages lues", now: nums.pages, goal: goals.pages, color: chartColor({ kind: "reading", color: "" }) },
    { label: "Mots anglais", now: nums.words, goal: goals.words, color: chartColor({ kind: "english", color: "" }) },
    { label: "Projets de tricot terminés", now: nums.knitFinished, goal: goals.knitProjects, color: chartColor({ kind: "knitting", color: "" }) },
    { label: "Heures de révision", now: Math.round(study.seconds / 3600), goal: goals.studyHours, color: chartColor({ kind: "study", color: "" }) },
    { label: "Chapitres maîtrisés", now: study.mastered, goal: goals.chapters, color: chartColor({ kind: "study", color: "" }) },
    { label: "Heures investies au total", now: Math.round(nums.seconds / 3600), goal: goals.hours, color: "#B97389" },
  ];
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Metric label="Temps total investi" value={fmtHours(nums.seconds)} tint="#F8E9EB" />
        <Metric label="Livres" value={nums.booksFinished} tint="#FBF0F2" />
        <Metric label="Pages" value={nums.pages.toLocaleString("fr-FR")} tint="#F4EBDD" />
        <Metric label="Projets créatifs" value={nums.knitFinished} tint="#EDF1EA" />
        <Metric label="Mots anglais" value={nums.words} tint="#EFE9F5" />
        <Metric label="Heures d’anglais" value={fmtHours(eng.seconds)} tint="#F3EFF8" />
        <Metric label="Chapitres maîtrisés" value={study.mastered} tint="#F4EBDD" />
        <Metric label="Heures de révision" value={fmtHours(study.seconds)} tint="#FAF3E8" />
      </div>
      <Card eyebrow="Progression des objectifs" title={`Mes objectifs ${year}`}>
        <ul className="space-y-4">
          {goalRows.map((g) => (
            <li key={g.label}>
              <div className="mb-1 flex justify-between text-[13px]"><span className="font-semibold text-cocoa">{g.label}</span><span className="tabular-nums text-muted"><strong className="text-ink">{g.now.toLocaleString("fr-FR")}</strong> / {g.goal.toLocaleString("fr-FR")}</span></div>
              <ProgressBar value={g.goal ? (g.now / g.goal) * 100 : 0} color={g.color} />
            </li>
          ))}
        </ul>
      </Card>
      <Card eyebrow="Meilleures périodes" title="Mes temps forts">
        {best.bestMonth ? (
          <div className="grid grid-cols-2 gap-3">
            <Metric label="Meilleur mois" value={MONTHS[best.bestMonth.month]} delta={<span className="text-[12px] text-muted">{fmtDuration(best.bestMonth.seconds)}</span>} />
            <Metric label="Plus belle journée" value={best.bestDay ? new Date(best.bestDay.date + "T12:00").toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) : "—"} delta={best.bestDay && <span className="text-[12px] text-muted">{fmtDuration(best.bestDay.seconds)}</span>} />
            <Metric label="Jour préféré" value={best.bestWeekday ? WEEKDAYS[best.bestWeekday.weekday - 1].long : "—"} />
            <Metric label="Plus longue série active" value={`${best.longestRun} j`} delta={<span className="text-[12px] text-muted">{best.activeDays} jours actifs</span>} />
          </div>
        ) : <p className="text-sm text-muted">Tes temps forts apparaîtront dès tes premières séances.</p>}
      </Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card eyebrow="Lecture" title="Genres lus">
          {read.genres.length ? <SimpleBars data={read.genres.slice(0, 6).map((g) => ({ label: g.name.slice(0, 10), value: g.value }))} color="#D9688F" name="Livres" /> : <p className="text-sm text-muted">Aucun livre en cours ou terminé.</p>}
        </Card>
        <Card eyebrow="Habitudes" title="Réalisation mois par mois">
          {habitRates.some((m) => m.expected) ? <SimpleBars data={habitRates.map((m) => ({ label: MONTHS[m.month].slice(0, 1), value: m.rate == null ? 0 : Math.round(m.rate * 100) }))} color="#B97389" name="Taux" format={(v) => `${v}%`} /> : <p className="text-sm text-muted">Pas encore d’habitudes suivies cette année.</p>}
        </Card>
      </div>
      <p className="px-1 text-xs text-muted">Projets de tricot commencés : {knit.started.length} · laine utilisée (projets terminés) : {knit.yarn} g · séances de révision : {study.logs} · textes en anglais : {eng.texts} · total des séances : {sessionsIn(data, range).length} ({fmtDuration(sumSeconds(sessionsIn(data, range)))}).</p>
    </div>
  );
}
