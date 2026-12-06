"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { addDays, addMonths, addWeeks, addYears } from "date-fns";
import { motion } from "motion/react";
import { useAppData } from "@/lib/data";
import { cap, fmt, fmtDuration, fromKey, previousRange, rangeFor, toKey, todayKey, type Period } from "@/lib/dates";
import { englishStats, habitPeriod, knitStats, readingStats, sessionsIn, studyStats, sumSeconds, taskStats, timeByActivity, writtenReview } from "@/lib/stats";
import { EmptyState, Loading, PageHeader } from "@/components/ui/layout";
import { MoodFace, Segmented } from "@/components/ui/fields";
import { IconButton } from "@/components/ui/button";
import { Card, Delta, Metric, TimeDistribution, YearReport } from "@/components/stats-blocks";
import { Illustration } from "@/components/glyphs";

export default function ReviewsPage() {
  return <Suspense fallback={<Loading />}><Reviews /></Suspense>;
}

const LABEL = { day: "aujourd’hui", week: "cette semaine", month: "ce mois-ci", year: "cette année" } as const;
const TITLE = { day: "Bilan du jour", week: "Bilan de la semaine", month: "Bilan du mois", year: "Bilan de l’année" } as const;

function Reviews() {
  const data = useAppData();
  const params = useSearchParams();
  const router = useRouter();
  const period = (params.get("p") as Period) || "day";
  const anchor = params.get("d") || todayKey();
  const go = (p: Period, d: string) => router.replace(`/reviews/?p=${p}&d=${d}`, { scroll: false });
  if (!data) return <Loading />;
  const range = rangeFor(period, anchor);
  const prev = previousRange(period, anchor);
  const step = (dir: 1 | -1) => {
    const d = fromKey(anchor);
    go(period, toKey(period === "day" ? addDays(d, dir) : period === "week" ? addWeeks(d, dir) : period === "month" ? addMonths(d, dir) : addYears(d, dir)));
  };
  const isCurrent = range.from <= todayKey() && todayKey() <= range.to;
  const label = isCurrent ? LABEL[period] : period === "day" ? "Ce jour-là" : period === "week" ? "Cette semaine-là" : period === "month" ? "Ce mois-là" : "Cette année-là";
  const text = writtenReview(data, range, label);
  const total = sumSeconds(sessionsIn(data, range));
  const prevTotal = sumSeconds(sessionsIn(data, prev));
  const tasks = taskStats(data, range), habits = habitPeriod(data, range);
  const read = readingStats(data, range), eng = englishStats(data, range), knit = knitStats(data, range), study = studyStats(data, range);
  const journal = period === "day" ? data.journal.find((j) => j.date === anchor) : undefined;
  const moods = data.journal.filter((j) => j.mood && j.date >= range.from && j.date <= range.to);
  const avgMood = moods.length ? Math.round(moods.reduce((a, j) => a + j.mood, 0) / moods.length) : 0;
  const top = timeByActivity(data, range).filter((x) => x.seconds > 0)[0];
  const title = period === "day" ? cap(fmt(anchor, "EEEE d MMMM")) : period === "week" ? `Semaine du ${fmt(range.from, "d MMMM")}` : period === "month" ? cap(fmt(anchor, "MMMM yyyy")) : fmt(anchor, "yyyy");

  return (
    <div>
      <PageHeader back="/activities/" eyebrow="Bilans automatiques" title={<>Mes <em className="text-[var(--accent-deep)]">bilans</em></>} subtitle="Rédigés uniquement à partir de ce que tu as réellement enregistré." />
      <Segmented value={period} onChange={(p) => go(p, anchor)} options={[{ value: "day", label: "Jour" }, { value: "week", label: "Semaine" }, { value: "month", label: "Mois" }, { value: "year", label: "Année" }]} />
      <div className="mt-5 flex items-center gap-2">
        <IconButton label="Précédent" onClick={() => step(-1)}><ChevronLeft size={20} /></IconButton>
        <h2 className="flex-1 text-center font-display text-[1.6rem] font-medium text-ink">{title}</h2>
        <IconButton label="Suivant" onClick={() => step(1)}><ChevronRight size={20} /></IconButton>
      </div>
      <motion.div key={period + range.from} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-5 space-y-4">
        <section className="relative overflow-hidden rounded-[2rem] p-6 shadow-[var(--shadow-soft)]" style={{ background: "linear-gradient(150deg,#F8E9EB 0%,#FAF7F2 55%,#EFE9F5 100%)" }}>
          <div className="absolute -right-6 -top-4 opacity-70"><Illustration name={period === "day" ? "moon" : period === "year" ? "flowers" : "books"} size={120} /></div>
          <p className="eyebrow">{TITLE[period]}</p>
          <p className="relative mt-3 max-w-[38rem] font-display text-[1.65rem] leading-snug text-ink sm:text-3xl">
            {text ?? (period === "day" ? "Rien d’enregistré ce jour-là. Les jours calmes font aussi partie de l’année." : "Aucune activité enregistrée sur cette période pour l’instant.")}
          </p>
          {(journal?.mood || avgMood > 0) && <div className="relative mt-4 flex items-center gap-2 text-sm text-cocoa"><MoodFace mood={journal?.mood || avgMood} size={28} />{period === "day" ? "Humeur du jour" : `Humeur moyenne sur ${moods.length} jour${moods.length > 1 ? "s" : ""}`}</div>}
        </section>

        {total === 0 && tasks.total === 0 && habits.total === 0 ? null : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Metric label="Temps investi" value={fmtDuration(total, { compact: true })} delta={<Delta now={Math.round(total / 60)} before={Math.round(prevTotal / 60)} format={(v) => fmtDuration(v * 60)} />} tint="#F8E9EB" />
              <Metric label="Tâches" value={`${tasks.done}/${tasks.total}`} tint="#F4EBDD" />
              <Metric label="Habitudes" value={habits.done} delta={habits.expected ? <span className="text-[12px] text-muted">{Math.round(habits.rate * 100)} % des prévues</span> : undefined} tint="#EDF1EA" />
              <Metric label="Activité phare" value={top ? top.activity.name.replace(/^(My |BTS SIO )/, "").split(" ")[0] : "—"} tint="#EFE9F5" />
            </div>
            {total > 0 && <Card eyebrow="Répartition" title="Où est allé mon temps"><TimeDistribution data={data} range={range} /></Card>}
            <Card eyebrow="Réalisations" title="En détail">
              <ul className="grid gap-2 text-[14px] sm:grid-cols-2">
                {[
                  ["Livres terminés", read.finished.length], ["Pages lues", read.pages], ["Mots anglais appris", eng.words], ["Leçons de grammaire", eng.lessons],
                  ["Textes rédigés", eng.texts], ["Minutes d’écoute", eng.listeningMin], ["Projets de tricot terminés", knit.finished.length], ["Rangs tricotés", knit.rows],
                  ["Séances de révision", study.logs], ["Chapitres maîtrisés", study.masteredInRange], ["Exercices", study.exercises], ["Examens blancs", study.mocks],
                ].filter(([, v]) => Number(v) > 0).map(([k, v]) => (
                  <li key={String(k)} className="flex justify-between rounded-2xl bg-cream px-4 py-2.5"><span className="text-cocoa">{k}</span><span className="font-semibold text-ink">{v}</span></li>
                ))}
              </ul>
              {read.finished.length > 0 && <p className="mt-3 text-sm text-cocoa">📚 {read.finished.map((b) => `« ${b.title} »`).join(", ")}</p>}
              {knit.finished.length > 0 && <p className="mt-1 text-sm text-cocoa">🧶 {knit.finished.map((p) => p.name).join(", ")}</p>}
            </Card>
          </>
        )}
        {journal && (journal.proud || journal.gratitude || journal.tomorrow) && (
          <Card eyebrow="Mon journal" title="Mes mots du jour">
            {journal.proud && <p className="text-[14px] text-cocoa"><strong className="text-ink">Fierté :</strong> {journal.proud}</p>}
            {journal.gratitude && <p className="mt-1 text-[14px] text-cocoa"><strong className="text-ink">Gratitude :</strong> {journal.gratitude}</p>}
            {journal.tomorrow && <p className="mt-1 text-[14px] text-cocoa"><strong className="text-ink">Pour demain :</strong> {journal.tomorrow}</p>}
          </Card>
        )}
        {period === "year" && <YearReport data={data} year={fromKey(anchor).getFullYear()} range={range} />}
        {total === 0 && tasks.total === 0 && period !== "day" && period !== "year" && <EmptyState compact illustration="chart" title="Bilan en attente" text="Il se remplira automatiquement au fil de tes séances." />}
      </motion.div>
    </div>
  );
}
