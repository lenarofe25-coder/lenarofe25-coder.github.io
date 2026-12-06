"use client";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, BookOpen, Feather, GraduationCap, Hourglass, Languages, Play, Sparkles } from "lucide-react";
import { useAppData } from "@/lib/data";
import { daysIn, fmtDuration, fmtHours, fromKey, longDate, rangeFor, todayKey, WEEKDAYS, yearProgress, isoDay, previousRange } from "@/lib/dates";
import { englishStats, habitPeriod, readingStats, sessionsIn, sumSeconds, taskStats, timeByActivity, yearNumbers, writtenReview } from "@/lib/stats";
import { chartColor } from "@/lib/colors";
import { useMediaUrl } from "@/lib/media";
import { DayPlan, HabitChecklist } from "@/components/day";
import { useTimerControls } from "@/components/timer";
import { Section, Loading } from "@/components/ui/layout";
import { ProgressBar, Ring } from "@/components/ui/progress";
import { ActivityIcon, KnittingGlyph } from "@/components/glyphs";
import { MoodFace } from "@/components/ui/fields";
import { cn } from "@/lib/cn";

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return "Douce nuit";
  if (h < 12) return "Bonjour";
  if (h < 18) return "Bel après-midi";
  return "Bonsoir";
}

export default function HomePage() {
  const data = useAppData();
  const { pick } = useTimerControls();
  const photo = useMediaUrl(data?.profile.photoId);
  if (!data) return <Loading />;
  const today = todayKey();
  const year = data.profile.year;
  const yp = yearProgress(year);
  const todayRange = { from: today, to: today };
  const week = rangeFor("week", today);
  const month = rangeFor("month", today);
  const todayTime = timeByActivity(data, todayRange).filter((x) => x.seconds > 0);
  const todaySeconds = todayTime.reduce((a, x) => a + x.seconds, 0);
  const weekSeconds = sumSeconds(sessionsIn(data, week));
  const lastWeekSeconds = sumSeconds(sessionsIn(data, previousRange("week", today)));
  const weekGoal = data.profile.weeklyGoalMinutes * 60;
  const nums = yearNumbers(data, year);
  const journal = data.journal.find((j) => j.date === today);
  const evening = new Date().getHours() >= 18;
  const dayReview = writtenReview(data, todayRange, "aujourd’hui");
  const dueWords = data.words.filter((w) => w.srs.due <= today).length;
  const dueChapters = data.chapters.filter((c) => c.nextReview && c.nextReview <= today && c.status !== "mastered").length;
  const mRead = readingStats(data, month), mEng = englishStats(data, month), mTask = taskStats(data, month), mHab = habitPeriod(data, month);

  return (
    <div>
      {/* En-tête */}
      <header className="safe-top flex items-start gap-4 pt-3">
        <div className="min-w-0 flex-1">
          <p className="eyebrow">{longDate(today)}</p>
          <h1 className="mt-2 font-display text-[2.6rem] font-medium leading-[1] text-ink sm:text-6xl">
            {greeting()},<br /><em className="text-[var(--accent-deep)]">{data.profile.firstName || "toi"}</em>
          </h1>
        </div>
        <Link href="/profile/" aria-label="Profil" className="tap mt-1 grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-paper bg-[var(--accent-soft)] shadow-[var(--shadow-soft)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {photo ? <img src={photo} alt="" className="h-full w-full object-cover" /> : <span className="font-display text-2xl text-[var(--accent-ink)]">{(data.profile.firstName || "M")[0]}</span>}
        </Link>
      </header>

      {/* Progression de l'année */}
      <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="paper-tint relative mt-6 overflow-hidden p-5">
        <div className="flex items-center gap-5">
          <Ring value={yp.pct} size={92} stroke={7} label={`Année ${year} : ${Math.round(yp.pct)} %`}>
            <div>
              <p className="font-display text-2xl font-medium leading-none text-ink">{yp.before ? `J-${yp.before}` : `${Math.round(yp.pct)}%`}</p>
              <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-widest text-muted">{year}</p>
            </div>
          </Ring>
          <div className="min-w-0 flex-1">
            <p className="eyebrow">My year {year}</p>
            {yp.before ? (
              <p className="mt-1 font-display text-[1.45rem] leading-tight text-ink">Plus que <strong className="font-semibold">{yp.before} jour{yp.before > 1 ? "s" : ""}</strong> avant le début de ton année.</p>
            ) : yp.daysLeft === 0 && yp.pct === 100 ? (
              <p className="mt-1 font-display text-[1.45rem] leading-tight text-ink">Ton année {year} est accomplie. Découvre ton bilan.</p>
            ) : (
              <p className="mt-1 font-display text-[1.45rem] leading-tight text-ink">Jour <strong className="font-semibold">{yp.day}</strong> sur {yp.total} · encore {yp.daysLeft} jours à écrire.</p>
            )}
          </div>
        </div>
        <YearDots year={year} />
      </motion.section>

      {/* Raccourcis */}
      <div className="mt-4 grid grid-cols-2 gap-3">
        <button onClick={pick} className="tap flex h-14 items-center justify-center gap-2 rounded-full bg-cocoa text-sm font-semibold text-cream shadow-[var(--shadow-soft)]"><Play size={16} fill="currentColor" /> Démarrer un chrono</button>
        <Link href="/journal/" className="tap flex h-14 items-center justify-center gap-2 rounded-full border border-line bg-paper text-sm font-semibold text-cocoa">
          {journal?.mood ? <MoodFace mood={journal.mood} size={22} /> : <Feather size={16} />} {journal ? "Mon journal" : "Écrire ma journée"}
        </Link>
      </div>

      <div className="lg:grid lg:grid-cols-[1.25fr_1fr] lg:gap-8">
        <div>
          {/* TODAY'S PLAN */}
          <Section eyebrow={WEEKDAYS[isoDay(today) - 1].long} title="Today’s plan" action={<Link href={`/calendar/?v=day&d=${today}`} className="text-[13px] font-semibold text-[var(--accent-ink)]">Calendrier</Link>}>
            <div className="paper p-4"><DayPlan data={data} date={today} /></div>
          </Section>

          {/* Habitudes */}
          <Section eyebrow="Habit tracker" title="Mes habitudes du jour" action={<Link href="/habits/" className="text-[13px] font-semibold text-[var(--accent-ink)]">Tout voir</Link>}>
            <HabitChecklist data={data} date={today} />
          </Section>

          {(dueWords > 0 || dueChapters > 0) && (
            <Section eyebrow="Révisions espacées" title="À revoir aujourd’hui">
              <div className="grid grid-cols-2 gap-3">
                {dueWords > 0 && (
                  <Link href="/activities/english/?tab=review" className="tap rounded-[1.6rem] bg-[#EFE9F5] p-4">
                    <Languages size={20} className="text-lavender-deep" />
                    <p className="mt-3 font-display text-3xl font-medium text-ink">{dueWords}</p>
                    <p className="text-[13px] font-semibold text-cocoa">mot{dueWords > 1 ? "s" : ""} anglais</p>
                  </Link>
                )}
                {dueChapters > 0 && (
                  <Link href="/activities/study/" className="tap rounded-[1.6rem] bg-beige p-4">
                    <GraduationCap size={20} className="text-sand-deep" />
                    <p className="mt-3 font-display text-3xl font-medium text-ink">{dueChapters}</p>
                    <p className="text-[13px] font-semibold text-cocoa">chapitre{dueChapters > 1 ? "s" : ""} BTS</p>
                  </Link>
                )}
              </div>
            </Section>
          )}
        </div>

        <div>
          {/* Temps du jour */}
          <Section eyebrow="Time tracking" title="Mon temps aujourd’hui" action={<Link href="/time/" className="text-[13px] font-semibold text-[var(--accent-ink)]">Historique</Link>}>
            <div className="paper p-5">
              <div className="flex items-end justify-between">
                <p className="font-display text-5xl font-medium leading-none text-ink">{fmtDuration(todaySeconds)}</p>
                <Hourglass size={22} className="mb-1 text-powder-deep" strokeWidth={1.5} />
              </div>
              {todayTime.length === 0 ? (
                <p className="mt-3 text-sm text-muted">Lance un chrono depuis une tâche, ou ajoute une séance passée dans l’historique.</p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {todayTime.map(({ activity, seconds }) => (
                    <li key={activity.id}>
                      <div className="mb-1 flex items-center justify-between text-[13px]"><span className="flex items-center gap-1.5 font-semibold text-cocoa"><ActivityIcon icon={activity.icon} size={14} />{activity.name}</span><span className="font-semibold tabular-nums text-ink">{fmtDuration(seconds)}</span></div>
                      <ProgressBar value={(seconds / todaySeconds) * 100} color={chartColor(activity)} height={6} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Section>

          {/* Semaine */}
          <Section eyebrow="Cette semaine" title="Progression hebdo">
            <div className="paper p-5">
              <div className="flex items-center gap-4">
                <Ring value={weekGoal ? (weekSeconds / weekGoal) * 100 : 0} size={78} stroke={6} color="#B97389">
                  <p className="text-sm font-bold text-ink">{weekGoal ? Math.min(999, Math.round((weekSeconds / weekGoal) * 100)) : 0}%</p>
                </Ring>
                <div>
                  <p className="font-display text-3xl font-medium leading-none text-ink">{fmtDuration(weekSeconds)}</p>
                  <p className="mt-1 text-[13px] text-muted">sur un objectif de {fmtDuration(weekGoal)}</p>
                  {lastWeekSeconds > 0 && <p className="mt-0.5 text-[12px] font-semibold text-cocoa">{weekSeconds >= lastWeekSeconds ? "▲" : "▼"} {fmtDuration(Math.abs(weekSeconds - lastWeekSeconds))} vs semaine dernière</p>}
                </div>
              </div>
              <WeekStrip data={data} />
            </div>
          </Section>

          {/* Mois */}
          <Section eyebrow={fromKey(today).toLocaleDateString("fr-FR", { month: "long" })} title="Ce mois-ci" action={<Link href="/stats/?p=month" className="text-[13px] font-semibold text-[var(--accent-ink)]">Statistiques</Link>}>
            <div className="grid grid-cols-2 gap-3">
              <MiniStat label="Temps investi" value={fmtHours(sumSeconds(sessionsIn(data, month)))} tint="#F8E9EB" />
              <MiniStat label="Tâches faites" value={mTask.total ? `${Math.round(mTask.rate * 100)} %` : "—"} sub={`${mTask.done}/${mTask.total}`} tint="#F4EBDD" />
              <MiniStat label="Habitudes" value={mHab.expected ? `${Math.round(mHab.rate * 100)} %` : "—"} sub={`${mHab.done} réalisées`} tint="#EDF1EA" />
              <MiniStat label="Pages · mots" value={`${mRead.pages} · ${mEng.words}`} sub="lues · appris" tint="#EFE9F5" />
            </div>
          </Section>
        </div>
      </div>

      {/* MY YEAR IN NUMBERS */}
      <Section eyebrow="Calculé à partir de tes activités" title={<>My year <em>in numbers</em></>} action={<Link href="/reviews/?p=year" className="text-[13px] font-semibold text-[var(--accent-ink)]">Bilan {year}</Link>}>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <NumberTile icon={<Hourglass size={18} />} label="Temps total investi" value={fmtHours(nums.seconds)} color="#DCAEBB" big />
          <NumberTile icon={<BookOpen size={18} />} label="Livres terminés" value={nums.booksFinished} color="#E8C6D0" />
          <NumberTile icon={<Sparkles size={18} />} label="Pages lues" value={nums.pages.toLocaleString("fr-FR")} color="#F4EBDD" />
          <NumberTile icon={<KnittingGlyph size={18} />} label="Projets créatifs terminés" value={nums.knitFinished} color="#A9B9A1" />
          <NumberTile icon={<Languages size={18} />} label="Mots anglais appris" value={nums.words} color="#C7B7D8" />
          <NumberTile icon={<GraduationCap size={18} />} label="Séances de révision" value={nums.studySessions} color="#E2C9A4" />
        </div>
      </Section>

      {/* Bilan du jour */}
      <Section eyebrow="Bilan de fin de journée" title="Ma journée en une phrase">
        <Link href="/reviews/?p=day" className="tap paper group flex items-center gap-4 p-5">
          <p className="flex-1 font-display text-[1.35rem] leading-snug text-ink">
            {dayReview ?? (evening ? "Rien d’enregistré aujourd’hui pour l’instant : un jour calme compte aussi." : "Ta journée commence : chaque séance enregistrée apparaîtra ici.")}
          </p>
          <ArrowRight size={20} className="shrink-0 text-muted transition-transform group-hover:translate-x-1" />
        </Link>
      </Section>
    </div>
  );
}

function MiniStat({ label, value, sub, tint }: { label: string; value: string; sub?: string; tint: string }) {
  return (
    <div className="rounded-[1.6rem] p-4" style={{ background: tint }}>
      <p className="text-[12px] font-semibold text-cocoa">{label}</p>
      <p className="mt-1 font-display text-[1.9rem] font-medium leading-none text-ink tabular-nums">{value}</p>
      {sub && <p className="mt-1 text-[12px] text-muted">{sub}</p>}
    </div>
  );
}

function NumberTile({ icon, label, value, color, big }: { icon: React.ReactNode; label: string; value: React.ReactNode; color: string; big?: boolean }) {
  return (
    <motion.div whileHover={{ y: -2 }} className={cn("relative overflow-hidden rounded-[1.7rem] border border-line bg-paper p-4", big && "col-span-2 sm:col-span-1")}>
      <span className="absolute -right-6 -top-6 h-20 w-20 rounded-full opacity-60" style={{ background: color }} />
      <span className="relative grid h-9 w-9 place-items-center rounded-full bg-paper/80 text-cocoa">{icon}</span>
      <p className="relative mt-4 font-display text-[2.3rem] font-medium leading-none tabular-nums text-ink">{value}</p>
      <p className="relative mt-1 text-[12.5px] font-medium text-muted">{label}</p>
    </motion.div>
  );
}

/** 12 rangées de points : un point par jour de l'année, rempli jusqu'à aujourd'hui. */
function YearDots({ year }: { year: number }) {
  const today = todayKey();
  const days = daysIn({ from: `${year}-01-01`, to: `${year}-12-31` });
  return (
    <div className="mt-5 grid grid-cols-[repeat(46,minmax(0,1fr))] gap-[3px] sm:grid-cols-[repeat(61,minmax(0,1fr))]" aria-hidden>
      {days.map((d) => (
        <span key={d} className="aspect-square rounded-full" style={{ background: d < today ? "var(--accent-deep)" : d === today ? "#705D4C" : "rgb(220 174 187 / .25)" }} />
      ))}
    </div>
  );
}

function WeekStrip({ data }: { data: ReturnType<typeof useAppData> & object }) {
  const today = todayKey();
  const days = daysIn(rangeFor("week", today));
  const per = days.map((d) => ({ d, s: data.sessions.filter((x) => x.date === d).reduce((a, x) => a + x.seconds, 0), planned: data.tasks.filter((t) => t.date === d && t.status !== "postponed").reduce((a, t) => a + t.duration * 60, 0) }));
  const max = Math.max(3600, ...per.map((p) => Math.max(p.s, p.planned)));
  return (
    <div className="mt-5 grid grid-cols-7 gap-2">
      {per.map(({ d, s, planned }, i) => {
        const rest = data.profile.restDays.includes(i + 1);
        return (
          <div key={d} className="flex flex-col items-center gap-1.5">
            <div className="relative flex h-20 w-full items-end justify-center rounded-xl bg-cream" title={`${fmtDuration(s)} / prévu ${fmtDuration(planned)}`}>
              {planned > 0 && <span className="absolute inset-x-1.5 bottom-0 rounded-lg border border-dashed border-powder/70" style={{ height: `${(planned / max) * 100}%` }} />}
              <motion.span initial={{ height: 0 }} animate={{ height: `${(s / max) * 100}%` }} transition={{ duration: 0.8, delay: i * 0.04 }} className="relative w-3/5 rounded-lg" style={{ background: d === today ? "#B97389" : "#DCAEBB" }} />
              {rest && s === 0 && <span className="absolute inset-0 grid place-items-center text-[10px] font-semibold text-muted">repos</span>}
            </div>
            <span className={cn("text-[11px] font-semibold", d === today ? "text-ink" : "text-muted")}>{WEEKDAYS[i].letter}</span>
          </div>
        );
      })}
    </div>
  );
}
