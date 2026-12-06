"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { motion } from "motion/react";
import { Play, Plus } from "lucide-react";
import { useAppData, type AppData } from "@/lib/data";
import { fmtHours, MONTHS, rangeFor, shortDate } from "@/lib/dates";
import { knitStats } from "@/lib/stats";
import { ACTIVITY_IDS } from "@/lib/seed";
import type { KnitStatus } from "@/lib/types";
import { KNIT_STATUS, KnitLogSheet, ProjectSheet } from "@/components/forms/knitting";
import { KnitPhoto } from "@/components/knit-photo";
import { EmptyState, Loading, PageHeader, Tabs } from "@/components/ui/layout";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/fields";
import { useTimerControls } from "@/components/timer";
import { Card, Metric } from "@/components/stats-blocks";
import { SimpleBars } from "@/components/charts";

type Tab = "projects" | "gallery" | "journal" | "stats";
const SAGE = "#4A8043";

export default function KnittingPage() {
  return <Suspense fallback={<Loading />}><Knitting /></Suspense>;
}

function Knitting() {
  const data = useAppData();
  const params = useSearchParams();
  const router = useRouter();
  const tab = (params.get("tab") as Tab) || "projects";
  const [adding, setAdding] = useState(false);
  const [log, setLog] = useState(false);
  const { start } = useTimerControls();
  if (!data) return <Loading />;
  const current = data.knitProjects.filter((p) => p.status === "inprogress");
  return (
    <div>
      <PageHeader back="/activities/" eyebrow="Activité 3" title={<>My Knitting <em className="text-sage-deep">Studio</em></>}
        action={<Button size="icon" variant="accent" aria-label="Nouveau projet" onClick={() => setAdding(true)}><Plus size={20} /></Button>} />
      <div className="mb-5 grid grid-cols-2 gap-2">
        <Button variant="soft" onClick={() => start({ activityId: ACTIVITY_IDS.knitting, label: current[0] ? `Tricot · ${current[0].name}` : "Tricot", refType: current[0] ? "knit" : undefined, refId: current[0]?.id })}><Play size={14} fill="currentColor" /> Tricoter</Button>
        <Button variant="outline" onClick={() => setLog(true)}><Plus size={15} /> Progression</Button>
      </div>
      <Tabs value={tab} onChange={(t) => router.replace(`/activities/knitting/?tab=${t}`, { scroll: false })} items={[
        { value: "projects", label: "Projets", count: data.knitProjects.length },
        { value: "gallery", label: "Galerie" },
        { value: "journal", label: "Journal", count: data.knitLogs.length },
        { value: "stats", label: "Statistiques" },
      ]} />
      <div className="mt-5">
        {tab === "projects" && <Projects data={data} onAdd={() => setAdding(true)} />}
        {tab === "gallery" && <Gallery data={data} />}
        {tab === "journal" && <Journal data={data} />}
        {tab === "stats" && <Stats data={data} />}
      </div>
      <ProjectSheet open={adding} onClose={() => setAdding(false)} onSaved={(p) => router.push(`/activities/knitting/project/?id=${p.id}`)} />
      <KnitLogSheet open={log} onClose={() => setLog(false)} projectId={current[0]?.id} />
    </div>
  );
}

function Projects({ data, onAdd }: { data: AppData; onAdd: () => void }) {
  const [filter, setFilter] = useState<KnitStatus | "all">("all");
  if (!data.knitProjects.length) return <EmptyState illustration="yarn" title="Ton studio est prêt" text="Crée ton premier projet : photo, laine, aiguilles, patron… tout au même endroit." action={<Button onClick={onAdd}><Plus size={16} /> Nouveau projet</Button>} />;
  const order: Record<KnitStatus, number> = { inprogress: 0, paused: 1, idea: 2, finished: 3 };
  const list = data.knitProjects.filter((p) => filter === "all" || p.status === filter).sort((a, b) => order[a.status] - order[b.status] || b.updatedAt.localeCompare(a.updatedAt));
  return (
    <>
      <div className="-mx-5 mb-4 flex gap-2 overflow-x-auto px-5 no-scrollbar">
        <Chip active={filter === "all"} onClick={() => setFilter("all")} color="#A9B9A1">Tous</Chip>
        {(Object.keys(KNIT_STATUS) as KnitStatus[]).map((s) => <Chip key={s} active={filter === s} onClick={() => setFilter(s)} color="#A9B9A1">{KNIT_STATUS[s]}</Chip>)}
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {list.map((p, i) => {
          const rows = data.knitLogs.filter((l) => l.projectId === p.id).reduce((a, l) => a + l.rows, 0);
          return (
            <motion.div key={p.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 10) * 0.04 }}>
              <Link href={`/activities/knitting/project/?id=${p.id}`} className="tap block overflow-hidden rounded-[1.6rem] border border-line bg-paper shadow-[var(--shadow-soft)]">
                <KnitPhoto id={p.photoId} name={p.name} className="aspect-square" />
                <div className="p-3">
                  <p className="truncate font-display text-lg font-medium text-ink">{p.name}</p>
                  <p className="truncate text-[12px] text-muted">{p.type || "Création"} · {KNIT_STATUS[p.status]}</p>
                  {p.rows > 0 && p.status !== "finished" && (
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-beige"><div className="h-full rounded-full" style={{ width: `${Math.min(100, (rows / p.rows) * 100)}%`, background: SAGE }} /></div>
                  )}
                </div>
              </Link>
            </motion.div>
          );
        })}
      </div>
    </>
  );
}

function Gallery({ data }: { data: AppData }) {
  const done = data.knitProjects.filter((p) => p.status === "finished").sort((a, b) => (b.endDate ?? "").localeCompare(a.endDate ?? ""));
  if (!done.length) return <EmptyState illustration="yarn" title="Bientôt tes créations ici" text="Chaque projet terminé rejoint ta galerie, comme une petite exposition." />;
  return (
    <div className="columns-2 gap-3 sm:columns-3">
      {done.map((p, i) => (
        <motion.div key={p.id} initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.05 }} className="mb-3 break-inside-avoid">
          <Link href={`/activities/knitting/project/?id=${p.id}`} className="block rounded-[1.2rem] bg-paper p-2 pb-3 shadow-[var(--shadow-soft)]" style={{ transform: `rotate(${i % 2 ? 0.8 : -0.8}deg)` }}>
            <KnitPhoto id={p.photoId} name={p.name} className={i % 3 === 0 ? "aspect-[3/4] rounded-[0.9rem]" : "aspect-square rounded-[0.9rem]"} />
            <p className="mt-2 px-1 font-display text-lg italic text-ink">{p.name}</p>
            <p className="px-1 text-[11.5px] text-muted">{p.endDate ? shortDate(p.endDate) : ""}{p.yarnColor ? ` · ${p.yarnColor}` : ""}</p>
          </Link>
        </motion.div>
      ))}
    </div>
  );
}

function Journal({ data }: { data: AppData }) {
  const logs = [...data.knitLogs].sort((a, b) => b.date.localeCompare(a.date));
  if (!logs.length) return <EmptyState compact illustration="yarn" title="Journal vide" text="Note chaque avancée : rangs, temps, photo, techniques apprises." />;
  return (
    <ul className="space-y-2.5">
      {logs.map((l) => {
        const p = data.knitProjects.find((x) => x.id === l.projectId);
        return (
          <li key={l.id}><Link href={`/activities/knitting/project/?id=${l.projectId}`} className="paper flex items-center gap-3 p-3">
            <KnitPhoto id={l.photoId ?? p?.photoId} className="h-14 w-14 shrink-0 rounded-2xl" />
            <div className="min-w-0 flex-1"><p className="truncate text-[14px] font-semibold text-ink">{p?.name ?? "Projet supprimé"}</p><p className="text-[12px] text-muted">{shortDate(l.date)}{l.rows ? ` · ${l.rows} rangs` : ""}{l.minutes ? ` · ${l.minutes} min` : ""}</p>{l.notes && <p className="truncate text-[12.5px] italic text-cocoa">{l.notes}</p>}</div>
          </Link></li>
        );
      })}
    </ul>
  );
}

function Stats({ data }: { data: AppData }) {
  const year = data.profile.year;
  const y = knitStats(data, rangeFor("year", `${year}-01-01`));
  const all = knitStats(data, { from: "1900-01-01", to: "2999-12-31" });
  const techniques = new Set<string>([...all.techniques, ...data.knitProjects.flatMap((p) => p.techniques.map((t) => t.toLowerCase()))]);
  const perMonth = MONTHS.map((m, i) => ({ label: m.slice(0, 1), value: data.knitProjects.filter((p) => p.status === "finished" && p.endDate?.startsWith(`${year}-${String(i + 1).padStart(2, "0")}`)).length }));
  const yarnAll = data.knitProjects.reduce((a, p) => a + (p.yarnQuantity || 0), 0);
  if (!data.knitProjects.length) return <EmptyState illustration="chart" title="Pas encore de statistiques" text="Elles se calculent à partir de tes projets et de ton journal." />;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Metric label="Projets commencés" value={data.knitProjects.filter((p) => p.status !== "idea").length} tint="#EDF1EA" />
        <Metric label="Projets terminés" value={data.knitProjects.filter((p) => p.status === "finished").length} tint="#EDF1EA" />
        <Metric label="En cours" value={all.inProgress.length} tint="#EDF1EA" />
        <Metric label={`Temps de tricot ${year}`} value={fmtHours(y.seconds)} tint="#FAF7F2" />
        <Metric label="Techniques apprises" value={techniques.size} tint="#FAF7F2" />
        <Metric label="Laine utilisée" value={`${yarnAll} g`} tint="#FAF7F2" />
        <Metric label={`Terminés en ${year}`} value={y.finished.length} tint="#FAF7F2" />
        <Metric label="Rangs tricotés" value={all.rows.toLocaleString("fr-FR")} tint="#FAF7F2" />
      </div>
      <Card eyebrow={String(year)} title="Créations terminées par mois"><SimpleBars data={perMonth} color={SAGE} name="Créations" /></Card>
      {techniques.size > 0 && (
        <Card eyebrow="Savoir-faire" title="Mes techniques">
          <div className="flex flex-wrap gap-2">{[...techniques].sort().map((t) => <span key={t} className="rounded-full bg-[#EDF1EA] px-3 py-1.5 text-[13px] font-medium capitalize text-cocoa">{t}</span>)}</div>
        </Card>
      )}
    </div>
  );
}
