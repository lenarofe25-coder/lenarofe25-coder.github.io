"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { addDays, addMonths, addWeeks, addYears } from "date-fns";
import { motion } from "motion/react";
import { useAppData } from "@/lib/data";
import { cap, fmt, fmtDuration, fmtHours, fromKey, previousRange, rangeFor, toKey, todayKey, type Period } from "@/lib/dates";
import { englishStats, habitPeriod, knitStats, readingStats, sessionsIn, studyStats, sumSeconds, taskStats, timeSeries, writtenReview } from "@/lib/stats";
import { Loading, PageHeader, EmptyState } from "@/components/ui/layout";
import { Segmented } from "@/components/ui/fields";
import { IconButton } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress";
import { Card, Delta, Metric, TimeBars, TimeDistribution, YearReport } from "@/components/stats-blocks";
import { Trend } from "@/components/charts";

export default function StatsPage() {
  return <Suspense fallback={<Loading />}><Stats /></Suspense>;
}

const LABEL: Record<Period, string> = { day: "Jour", week: "Semaine", month: "Mois", year: "Année" };

function Stats() {
  const data = useAppData();
  const params = useSearchParams();
  const router = useRouter();
  const period = (params.get("p") as Period) || "week";
  const anchor = params.get("d") || todayKey();
  const go = (p: Period, d: string) => router.replace(`/stats/?p=${p}&d=${d}`, { scroll: false });
  if (!data) return <Loading />;

  const range = rangeFor(period, anchor);
  const prev = previousRange(period, anchor);
  const step = (dir: 1 | -1) => {
    const d = fromKey(anchor);
    go(period, toKey(period === "day" ? addDays(d, dir) : period === "week" ? addWeeks(d, dir) : period === "month" ? addMonths(d, dir) : addYears(d, dir)));
  };
  const title = period === "day" ? cap(fmt(anchor, "EEEE d MMMM")) : period === "week" ? `${fmt(range.from, "d MMM")} – ${fmt(range.to, "d MMM")}` : period === "month" ? cap(fmt(anchor, "MMMM yyyy")) : `MY YEAR ${fmt(anchor, "yyyy")}`;

  const sessions = sessionsIn(data, range);
  const total = sumSeconds(sessions);
  const prevTotal = sumSeconds(sessionsIn(data, prev));
  const tasks = taskStats(data, range), prevTasks = taskStats(data, prev);
  const habits = habitPeriod(data, range), prevHabits = habitPeriod(data, prev);
  const read = readingStats(data, range), prevRead = readingStats(data, prev);
  const eng = englishStats(data, range), prevEng = englishStats(data, prev);
  const knit = knitStats(data, range), prevKnit = knitStats(data, prev);
  const study = studyStats(data, range);
  const prevStudy = studyStats(data, prev);
  const hasAny = total > 0 || tasks.done > 0 || habits.total > 0 || read.pages > 0 || eng.words > 0 || read.finished.length > 0 || knit.finished.length > 0;
  const prevName = { day: "hier", week: "la semaine précédente", month: "le mois précédent", year: "l’année précédente" }[period];
  const review = writtenReview(data, range, period === "day" ? "aujourd’hui" : period === "week" ? "cette semaine" : period === "month" ? "ce mois-ci" : "cette année");
  const weekGoal = data.profile.weeklyGoalMinutes * 60;

  return (
    <div>
      <PageHeader eyebrow="Statistics" title={<>Mes <em className="text-[var(--accent-deep)]">statistiques</em></>} subtitle="Tout est calculé à partir de ce que tu enregistres." />
      <Segmented value={period} onChange={(p) => go(p, anchor)} options={(["day", "week", "month", "year"] as Period[]).map((p) => ({ value: p, label: LABEL[p] }))} />
      <div className="mt-5 flex items-center gap-2">
        <IconButton label="Période précédente" onClick={() => step(-1)}><ChevronLeft size={20} /></IconButton>
        <h2 className="flex-1 text-center font-display text-[1.7rem] font-medium text-ink">{title}</h2>
        <IconButton label="Période suivante" onClick={() => step(1)}><ChevronRight size={20} /></IconButton>
      </div>

      <motion.div key={period + range.from} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} className="mt-5 space-y-4">
        {!hasAny ? (
          <div className="paper"><EmptyState illustration="chart" title="Pas encore de données" text="Aucune séance, tâche ou habitude enregistrée sur cette période. Tes statistiques apparaîtront ici, toujours calculées à partir de tes vraies activités." action={<Link href="/" className="text-sm font-semibold text-[var(--accent-ink)]">Retour à aujourd’hui</Link>} /></div>
        ) : (
          <>
            {/* En-tête chiffré */}
            <section className="paper-tint p-5">
              <p className="eyebrow">Temps investi</p>
              <div className="mt-1 flex flex-wrap items-end gap-3">
                <p className="font-display text-6xl font-medium leading-none text-ink">{period === "year" ? fmtHours(total) : fmtDuration(total)}</p>
                <Delta now={Math.round(total / 60)} before={Math.round(prevTotal / 60)} format={(v) => fmtDuration(v * 60)} />
              </div>
              <p className="mt-2 text-sm text-muted">{sessions.length} séance{sessions.length > 1 ? "s" : ""}{sessions.length ? ` · ${fmtDuration(total / sessions.length)} en moyenne` : ""} · comparé à {prevName} ({fmtDuration(prevTotal)})</p>
              {review && <p className="mt-4 border-t border-line/70 pt-4 font-display text-[1.25rem] leading-snug text-ink">{review}</p>}
            </section>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Metric label="Tâches terminées" value={`${tasks.done}/${tasks.total}`} delta={period !== "day" ? <Delta now={tasks.done} before={prevTasks.done} /> : undefined} />
              <Metric label="Habitudes réalisées" value={habits.done} delta={<span className="text-[12px] text-muted">{habits.expected ? `${Math.round(habits.rate * 100)} % des prévues` : "aucune prévue"}</span>} />
              <Metric label="Séances" value={sessions.length} delta={<Delta now={sessions.length} before={sessionsIn(data, prev).length} />} />
              <Metric label={period === "day" ? "Progression du jour" : "Objectifs atteints"} value={`${Math.round(tasks.rate * 100)} %`} delta={<span className="text-[12px] text-muted">des tâches prévues</span>} />
            </div>

            <Card eyebrow="Répartition" title="Temps par activité">
              {total > 0 ? <TimeDistribution data={data} range={range} /> : <p className="text-sm text-muted">Aucune séance chronométrée sur cette période.</p>}
            </Card>

            {period !== "day" && total > 0 && (
              <Card eyebrow="Évolution" title={period === "year" ? "Mois par mois" : "Jour par jour"}>
                <TimeBars data={data} rows={timeSeries(data, range, period === "year" ? "month" : "day")} height={period === "month" ? 240 : 220} />
              </Card>
            )}

            {period === "week" && (
              <Card eyebrow="Objectif hebdomadaire" title={`${fmtDuration(total)} / ${fmtDuration(weekGoal)}`}>
                <ProgressBar value={weekGoal ? (total / weekGoal) * 100 : 0} height={10} />
                <p className="mt-2 text-sm text-muted">{total >= weekGoal ? "Objectif atteint, bravo !" : `Encore ${fmtDuration(weekGoal - total)} pour l’atteindre.`} Modifiable dans Profil → Objectifs.</p>
              </Card>
            )}

            {habits.per.length > 0 && period !== "year" && (
              <Card eyebrow="Habit tracker" title="Habitudes" action={<Link href="/habits/" className="text-[13px] font-semibold text-[var(--accent-ink)]">Détails</Link>}>
                <ul className="space-y-3.5">
                  {habits.per.map(({ habit, stats }) => (
                    <li key={habit.id}>
                      <div className="mb-1 flex justify-between text-[13px]"><span className="font-semibold text-cocoa">{habit.name}</span><span className="tabular-nums text-muted">{stats.done}/{stats.expected} · série {stats.streak}</span></div>
                      <ProgressBar value={stats.rate * 100} color={habit.color} />
                    </li>
                  ))}
                </ul>
              </Card>
            )}

            {(period === "month" || period === "week") && (
              <Card eyebrow="Réalisations" title={`Comparé à ${prevName}`}>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <Metric label="Livres terminés" value={read.finished.length} delta={<Delta now={read.finished.length} before={prevRead.finished.length} />} tint="#FBF0F2" />
                  <Metric label="Pages lues" value={read.pages} delta={<Delta now={read.pages} before={prevRead.pages} />} tint="#FBF0F2" />
                  <Metric label="Mots anglais appris" value={eng.words} delta={<Delta now={eng.words} before={prevEng.words} />} tint="#F3EFF8" />
                  <Metric label="Leçons réalisées" value={eng.lessons} delta={<Delta now={eng.lessons} before={prevEng.lessons} />} tint="#F3EFF8" />
                  <Metric label="Projets créatifs terminés" value={knit.finished.length} delta={<Delta now={knit.finished.length} before={prevKnit.finished.length} />} tint="#EDF1EA" />
                  <Metric label="Chapitres maîtrisés" value={study.masteredInRange} delta={<Delta now={study.masteredInRange} before={prevStudy.masteredInRange} />} tint="#FAF3E8" />
                  <Metric label="Habitudes" value={habits.expected ? `${Math.round(habits.rate * 100)} %` : "—"} delta={<Delta now={Math.round(habits.rate * 100)} before={Math.round(prevHabits.rate * 100)} unit=" pts" />} tint="#F4EBDD" />
                </div>
              </Card>
            )}

            {period === "month" && (
              <Card eyebrow="Rythme" title="Minutes par jour">
                <Trend data={timeSeries(data, range, "day").map((r) => ({ label: r.label, key: r.key, value: data.activities.reduce((a, x) => a + Number(r[x.id] || 0), 0) }))} dataKey="value" color="#B97389" name="Temps" format={(v) => `${Math.round(v)}m`} />
              </Card>
            )}

            {period === "year" && <YearReport data={data} year={fromKey(anchor).getFullYear()} range={range} />}
          </>
        )}
      </motion.div>
    </div>
  );
}
