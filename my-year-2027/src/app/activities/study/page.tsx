"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { motion } from "motion/react";
import { BellRing, Play, Plus } from "lucide-react";
import { useAppData, type AppData } from "@/lib/data";
import { fmtDuration, fmtHours, rangeFor, shortDate, todayKey } from "@/lib/dates";
import { note20, studyStats } from "@/lib/stats";
import { ACTIVITY_IDS } from "@/lib/seed";
import type { StudyLog } from "@/lib/types";
import { CHAPTER_STATUS, StudyLogSheet, SubjectSheet } from "@/components/forms/study";
import { EmptyState, Loading, PageHeader, Section, Tabs } from "@/components/ui/layout";
import { Button } from "@/components/ui/button";
import { ProgressBar, Ring } from "@/components/ui/progress";
import { useTimerControls } from "@/components/timer";
import { Card, Metric } from "@/components/stats-blocks";
import { GradeLine, SimpleBars } from "@/components/charts";

type Tab = "subjects" | "sessions" | "grades" | "stats";
const SAND = "#C48A2A";

export default function StudyPage() {
  return <Suspense fallback={<Loading />}><Study /></Suspense>;
}

function Study() {
  const data = useAppData();
  const params = useSearchParams();
  const router = useRouter();
  const tab = (params.get("tab") as Tab) || "subjects";
  const [addSubject, setAddSubject] = useState(false);
  const [log, setLog] = useState<{ log?: StudyLog } | null>(null);
  const { start } = useTimerControls();
  if (!data) return <Loading />;
  const s = studyStats(data, { from: "1900-01-01", to: "2999-12-31" });
  const today = todayKey();
  const due = data.chapters.filter((c) => c.nextReview && c.nextReview <= today && c.status !== "mastered").sort((a, b) => (a.nextReview ?? "").localeCompare(b.nextReview ?? ""));
  const upcoming = data.chapters.filter((c) => c.nextReview && c.nextReview > today).sort((a, b) => (a.nextReview ?? "").localeCompare(b.nextReview ?? "")).slice(0, 4);
  return (
    <div>
      <PageHeader back="/activities/" eyebrow="Activité 4 · option SISR" title={<>BTS SIO <em className="text-sand-deep">Study</em></>} />
      <section className="paper-tint flex items-center gap-5 p-5" style={{ background: "linear-gradient(160deg,#F4EBDD,#FFFDFA 70%)" }}>
        <Ring value={s.progress * 100} color={SAND} size={96}><div><p className="font-display text-2xl text-ink">{Math.round(s.progress * 100)}%</p><p className="text-[10px] font-semibold uppercase tracking-widest text-muted">global</p></div></Ring>
        <div className="flex-1 text-sm text-cocoa">
          <p><strong className="text-ink">{s.mastered}</strong> / {s.chapters} chapitres maîtrisés</p>
          <p className="mt-0.5"><strong className="text-ink">{fmtHours(s.seconds)}</strong> de révision</p>
          <p className="mt-0.5">Moyenne : <strong className="text-ink">{s.avg != null ? `${s.avg.toFixed(1).replace(".", ",")}/20` : "—"}</strong></p>
        </div>
      </section>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button variant="soft" onClick={() => start({ activityId: ACTIVITY_IDS.study, label: "Révisions BTS" })}><Play size={14} fill="currentColor" /> Réviser</Button>
        <Button variant="outline" onClick={() => setLog({})}><Plus size={15} /> Noter une séance</Button>
      </div>

      {(due.length > 0 || upcoming.length > 0) && (
        <Section eyebrow="Révisions espacées" title="Rappels">
          <ul className="space-y-2">
            {due.map((c) => <ReminderRow key={c.id} data={data} chapterId={c.id} late />)}
            {upcoming.map((c) => <ReminderRow key={c.id} data={data} chapterId={c.id} />)}
          </ul>
        </Section>
      )}

      <div className="mt-6">
        <Tabs value={tab} onChange={(t) => router.replace(`/activities/study/?tab=${t}`, { scroll: false })} items={[
          { value: "subjects", label: "Matières", count: data.subjects.length },
          { value: "sessions", label: "Séances", count: data.studyLogs.length },
          { value: "grades", label: "Notes" },
          { value: "stats", label: "Statistiques" },
        ]} />
      </div>
      <div className="mt-5">
        {tab === "subjects" && (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              {data.subjects.map((sub, i) => {
                const ch = data.chapters.filter((c) => c.subjectId === sub.id);
                const m = ch.filter((c) => c.status === "mastered").length;
                const grades = data.studyItems.filter((x) => x.subjectId === sub.id && x.score != null);
                const avg = grades.length ? grades.reduce((a, g) => a + note20(g.score ?? 0, g.outOf), 0) / grades.length : null;
                const secs = s.bySubject.find((b) => b.id === sub.id)?.seconds ?? 0;
                return (
                  <motion.div key={sub.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
                    <Link href={`/activities/study/subject/?id=${sub.id}`} className="tap paper flex items-center gap-4 p-4">
                      <span className="h-12 w-1.5 shrink-0 rounded-full" style={{ background: sub.color }} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-display text-xl font-medium text-ink">{sub.name}</p>
                        <p className="text-[12px] text-muted">{m}/{ch.length} chapitres · {fmtDuration(secs)}{avg != null ? ` · ${avg.toFixed(1).replace(".", ",")}/20` : ""}</p>
                        {ch.length > 0 && (
                          <div className="mt-2 flex h-1.5 gap-[2px] overflow-hidden rounded-full">
                            {(["mastered", "toreview", "inprogress", "tolearn"] as const).map((st) => {
                              const n = ch.filter((c) => c.status === st).length;
                              return n ? <span key={st} style={{ flex: n, background: CHAPTER_STATUS[st].color }} /> : null;
                            })}
                          </div>
                        )}
                      </div>
                    </Link>
                  </motion.div>
                );
              })}
            </div>
            <Button variant="ghost" className="mt-3 w-full" onClick={() => setAddSubject(true)}><Plus size={16} /> Ajouter une matière</Button>
            <div className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1">{Object.values(CHAPTER_STATUS).map((c) => <span key={c.label} className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-cocoa"><span className="h-2.5 w-2.5 rounded-full" style={{ background: c.color }} />{c.label}</span>)}</div>
          </>
        )}
        {tab === "sessions" && <Sessions data={data} onEdit={(l) => setLog({ log: l })} />}
        {tab === "grades" && <Grades data={data} />}
        {tab === "stats" && <Stats data={data} />}
      </div>
      <SubjectSheet open={addSubject} onClose={() => setAddSubject(false)} />
      <StudyLogSheet open={!!log} onClose={() => setLog(null)} log={log?.log} />
    </div>
  );
}

function ReminderRow({ data, chapterId, late }: { data: AppData; chapterId: string; late?: boolean }) {
  const c = data.chapters.find((x) => x.id === chapterId)!;
  const sub = data.subjects.find((x) => x.id === c.subjectId);
  return (
    <li>
      <Link href={`/activities/study/subject/?id=${c.subjectId}&ch=${c.id}`} className="flex items-center gap-3 rounded-2xl bg-paper px-4 py-3 shadow-[var(--shadow-soft)]">
        <BellRing size={16} className={late ? "text-powder-deep" : "text-muted"} />
        <div className="min-w-0 flex-1"><p className="truncate text-[14px] font-semibold text-ink">{c.title}</p><p className="text-[12px] text-muted">{sub?.name}</p></div>
        <span className={`rounded-full px-2.5 py-1 text-[11.5px] font-semibold ${late ? "bg-blush text-[#A2506B]" : "bg-cream text-muted"}`}>{late ? (c.nextReview === todayKey() ? "aujourd’hui" : `en retard · ${shortDate(c.nextReview!)}`) : shortDate(c.nextReview!)}{c.reminderTime ? ` · ${c.reminderTime}` : ""}</span>
      </Link>
    </li>
  );
}

function Sessions({ data, onEdit }: { data: AppData; onEdit: (l: StudyLog) => void }) {
  const logs = [...data.studyLogs].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  if (!logs.length) return <EmptyState compact illustration="cap" title="Aucune séance notée" text="Après chaque révision, note l’objectif, le travail fait et la prochaine révision." />;
  return (
    <ul className="space-y-2.5">
      {logs.map((l) => {
        const sub = data.subjects.find((x) => x.id === l.subjectId);
        const ch = data.chapters.find((x) => x.id === l.chapterId);
        return (
          <li key={l.id}><button onClick={() => onEdit(l)} className="paper w-full p-4 text-left">
            <div className="flex items-start gap-3">
              <span className="mt-1 h-3 w-3 shrink-0 rounded-full" style={{ background: sub?.color }} />
              <div className="min-w-0 flex-1">
                <p className="text-[14.5px] font-semibold text-ink">{sub?.name ?? "Matière supprimée"}{ch ? ` · ${ch.title}` : ""}</p>
                <p className="text-[12px] text-muted">{shortDate(l.date)}{l.minutes ? ` · ${fmtDuration(l.minutes * 60)}` : ""}{l.nextReview ? ` · prochaine révision ${shortDate(l.nextReview)}` : ""}</p>
                {l.goal && <p className="mt-1 text-[13px] text-cocoa">🎯 {l.goal}</p>}
                {l.result && <p className="text-[13px] text-cocoa">Résultat : {l.result}</p>}
              </div>
            </div>
          </button></li>
        );
      })}
    </ul>
  );
}

function Grades({ data }: { data: AppData }) {
  const graded = data.studyItems.filter((i) => i.score != null).sort((a, b) => a.date.localeCompare(b.date));
  if (!graded.length) return <EmptyState compact illustration="chart" title="Aucune note" text="Ajoute tes exercices et examens blancs notés depuis chaque matière pour suivre l’évolution de tes résultats." />;
  const avg = graded.reduce((a, g) => a + note20(g.score ?? 0, g.outOf), 0) / graded.length;
  return (
    <div className="space-y-4">
      <Card eyebrow="Évolution des résultats" title={`Moyenne générale : ${avg.toFixed(2).replace(".", ",")}/20`}>
        <GradeLine data={graded.map((g) => ({ label: shortDate(g.date), value: Math.round(note20(g.score ?? 0, g.outOf) * 10) / 10, title: g.title }))} />
      </Card>
      <ul className="divide-y divide-line/70 overflow-hidden rounded-3xl border border-line bg-paper">
        {[...graded].reverse().map((g) => {
          const sub = data.subjects.find((s) => s.id === g.subjectId);
          return (
            <li key={g.id} className="flex items-center gap-3 px-4 py-3">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: sub?.color }} />
              <div className="min-w-0 flex-1"><p className="truncate text-[14px] font-semibold text-ink">{g.title}</p><p className="text-[12px] text-muted">{sub?.name} · {g.kind === "mock" ? "Examen blanc" : "Exercice"} · {shortDate(g.date)}</p></div>
              <span className="font-display text-xl text-ink">{String(g.score).replace(".", ",")}<span className="text-sm text-muted">/{g.outOf}</span></span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Stats({ data }: { data: AppData }) {
  const year = data.profile.year;
  const y = studyStats(data, rangeFor("year", `${year}-01-01`));
  const all = studyStats(data, { from: "1900-01-01", to: "2999-12-31" });
  const bars = all.bySubject.filter((b) => b.seconds > 0).map((b) => ({ label: b.name.length > 8 ? b.name.slice(0, 7) + "…" : b.name, value: Math.round(b.seconds / 60) }));
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Metric label="Temps total" value={fmtHours(all.seconds)} tint="#FAF3E8" />
        <Metric label={`Temps ${year}`} value={fmtHours(y.seconds)} tint="#FAF3E8" />
        <Metric label="Chapitres maîtrisés" value={`${all.mastered}/${all.chapters}`} tint="#EDF1EA" />
        <Metric label="Exercices faits" value={all.exercises} tint="#FAF7F2" />
        <Metric label="Examens blancs" value={all.mocks} tint="#FAF7F2" />
        <Metric label="Séances notées" value={all.logs} tint="#FAF7F2" />
        <Metric label="Moyenne" value={all.avg != null ? all.avg.toFixed(1).replace(".", ",") : "—"} tint="#FAF7F2" />
        <Metric label="Progression" value={`${Math.round(all.progress * 100)} %`} tint="#FAF7F2" />
      </div>
      <Card eyebrow="Répartition" title="Temps par matière">
        {bars.length ? <SimpleBars data={bars} color={SAND} name="Temps" format={(v) => (v >= 60 ? `${Math.round(v / 60)}h` : `${v}m`)} /> : <p className="text-sm text-muted">Le temps par matière apparaît quand tu notes tes séances (ou lances un chrono depuis une matière).</p>}
      </Card>
      <Card eyebrow="Chapitres" title="Où j’en suis">
        <ul className="space-y-3">
          {data.subjects.map((s) => {
            const ch = data.chapters.filter((c) => c.subjectId === s.id);
            const m = ch.filter((c) => c.status === "mastered").length;
            return <li key={s.id}><div className="mb-1 flex justify-between text-[13px]"><span className="font-semibold text-cocoa">{s.name}</span><span className="text-muted">{m}/{ch.length}</span></div><ProgressBar value={ch.length ? (m / ch.length) * 100 : 0} color={SAND} height={6} /></li>;
          })}
        </ul>
      </Card>
    </div>
  );
}
