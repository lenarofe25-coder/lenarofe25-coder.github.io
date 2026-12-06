"use client";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowUpRight, Clock, Feather, Flame, NotebookPen, ScrollText } from "lucide-react";
import { useAppData } from "@/lib/data";
import { fmtDuration, fmtHours, rangeFor, todayKey } from "@/lib/dates";
import { englishStats, habitPeriod, knitStats, readingStats, studyStats } from "@/lib/stats";
import { Loading, PageHeader, Section } from "@/components/ui/layout";
import { ActivityIcon } from "@/components/glyphs";
import { MoodFace } from "@/components/ui/fields";

export default function ActivitiesPage() {
  const data = useAppData();
  if (!data) return <Loading />;
  const year = rangeFor("year", `${data.profile.year}-01-01`);
  const read = readingStats(data, year), eng = englishStats(data, year), knit = knitStats(data, year), study = studyStats(data, year);
  const custom = data.activities.filter((a) => a.kind === "custom" && !a.archived);
  const cards = [
    { href: "/activities/reading/", kind: "reading", title: "Reading Journal", sub: `${data.books.filter((b) => b.status === "reading").length} en cours · ${read.finished.length} terminé${read.finished.length > 1 ? "s" : ""}`, color: "#DCAEBB", stat: fmtHours(read.seconds) },
    { href: "/activities/english/", kind: "english", title: "My English Journey", sub: `${data.words.length} mot${data.words.length > 1 ? "s" : ""} · ${data.words.filter((w) => w.status === "mastered").length} maîtrisés`, color: "#C7B7D8", stat: fmtHours(eng.seconds) },
    { href: "/activities/knitting/", kind: "knitting", title: "My Knitting Studio", sub: `${knit.inProgress.length} en cours · ${data.knitProjects.filter((p) => p.status === "finished").length} terminés`, color: "#A9B9A1", stat: fmtHours(knit.seconds) },
    { href: "/activities/study/", kind: "study", title: "BTS SIO Study", sub: `${study.mastered}/${study.chapters} chapitres maîtrisés`, color: "#E2C9A4", stat: fmtHours(study.seconds) },
  ];
  const today = todayKey();
  const hab = habitPeriod(data, { from: today, to: today });
  const journal = data.journal.find((j) => j.date === today);
  return (
    <div>
      <PageHeader eyebrow="My activities" title={<>Mes <em className="text-[var(--accent-deep)]">activités</em></>} subtitle="Quatre univers, un seul carnet." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((c, i) => (
          <motion.div key={c.href} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
            <Link href={c.href} className="tap group relative flex aspect-[4/5] flex-col overflow-hidden rounded-[2rem] p-4 text-ink shadow-[var(--shadow-soft)] sm:aspect-[5/6]"
              style={{ background: `linear-gradient(165deg, ${c.color} 0%, color-mix(in oklab, ${c.color} 45%, #FFFDFA) 100%)` }}>
              <span className="absolute -bottom-6 -right-6 opacity-[.18]"><ActivityIcon icon={c.kind} size={150} /></span>
              <span className="grid h-11 w-11 place-items-center rounded-full bg-paper/70"><ActivityIcon icon={c.kind} size={22} /></span>
              <ArrowUpRight size={18} className="absolute right-4 top-4 opacity-60 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              <p className="mt-auto font-display text-[1.55rem] font-medium leading-[1.02]">{c.title}</p>
              <p className="mt-1.5 text-[12px] font-medium text-cocoa">{c.sub}</p>
              <p className="mt-2 inline-flex items-center gap-1 text-[12px] font-bold"><Clock size={12} /> {c.stat} en {data.profile.year}</p>
            </Link>
          </motion.div>
        ))}
      </div>

      {custom.length > 0 && (
        <Section title="Mes autres activités">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {custom.map((a) => (
              <Link key={a.id} href={`/time/?a=${a.id}`} className="tap flex items-center gap-3 rounded-[1.5rem] p-3.5" style={{ background: a.color }}>
                <span className="grid h-10 w-10 place-items-center rounded-full bg-paper/70"><ActivityIcon icon={a.icon} size={18} /></span>
                <span><span className="block text-[14px] font-semibold text-ink">{a.name}</span><span className="block text-[12px] text-cocoa">{fmtDuration(data.sessions.filter((s) => s.activityId === a.id).reduce((x, s) => x + s.seconds, 0))}</span></span>
              </Link>
            ))}
          </div>
        </Section>
      )}

      <Section title="Mon quotidien">
        <div className="grid gap-3 sm:grid-cols-2">
          <HubLink href="/habits/" icon={<Flame size={20} />} title="Habit tracker" text={hab.expected ? `${hab.done}/${hab.expected} aujourd’hui` : "Mes habitudes et mes séries"} tint="#F8E9EB" />
          <HubLink href="/journal/" icon={journal?.mood ? <MoodFace mood={journal.mood} size={24} /> : <Feather size={20} />} title="Journal personnel" text={journal ? "Entrée du jour écrite" : "Écrire ma journée"} tint="#EFE9F5" />
          <HubLink href="/time/" icon={<Clock size={20} />} title="Suivi du temps" text={`${fmtDuration(data.sessions.filter((s) => s.date === today).reduce((a, s) => a + s.seconds, 0))} aujourd’hui · historique`} tint="#F4EBDD" />
          <HubLink href="/reviews/" icon={<ScrollText size={20} />} title="Bilans" text="Jour, semaine, mois, année" tint="#EDF1EA" />
          <HubLink href="/profile/schedule/" icon={<NotebookPen size={20} />} title="Planning hebdomadaire" text="Organiser ma semaine type" tint="#FAF3E8" />
        </div>
      </Section>
    </div>
  );
}

function HubLink({ href, icon, title, text, tint }: { href: string; icon: React.ReactNode; title: string; text: string; tint: string }) {
  return (
    <Link href={href} className="tap paper flex items-center gap-4 p-4">
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-cocoa" style={{ background: tint }}>{icon}</span>
      <span className="min-w-0 flex-1"><span className="block font-display text-xl font-medium text-ink">{title}</span><span className="block truncate text-[13px] text-muted">{text}</span></span>
      <ArrowUpRight size={18} className="text-muted" />
    </Link>
  );
}
