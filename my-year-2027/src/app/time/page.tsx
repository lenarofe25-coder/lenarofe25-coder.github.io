"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Play, Plus } from "lucide-react";
import { useAppData } from "@/lib/data";
import { addDaysKey, fmtDuration, fmtHours, longDate, rangeFor, todayKey } from "@/lib/dates";
import { sessionsIn, sumSeconds, timeSeries } from "@/lib/stats";
import { SessionSheet } from "@/components/forms/planner";
import { SessionList } from "@/components/day";
import { EmptyState, Loading, PageHeader, Section } from "@/components/ui/layout";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/fields";
import { useTimerControls } from "@/components/timer";
import { Card, Metric, TimeBars, TimeDistribution } from "@/components/stats-blocks";

export default function TimePage() {
  return <Suspense fallback={<Loading />}><Time /></Suspense>;
}

function Time() {
  const data = useAppData();
  const params = useSearchParams();
  const router = useRouter();
  const filter = params.get("a") ?? "all";
  const [adding, setAdding] = useState(false);
  const [limit, setLimit] = useState(30);
  const { pick } = useTimerControls();
  if (!data) return <Loading />;
  const today = todayKey();
  const sessions = data.sessions.filter((s) => filter === "all" || s.activityId === filter);
  const sub = { ...data, sessions };
  const tot = (r: { from: string; to: string }) => sumSeconds(sessionsIn(sub, r));
  const year = rangeFor("year", `${data.profile.year}-01-01`);
  const dates = [...new Set(sessions.map((s) => s.date))].sort().reverse().slice(0, limit);
  const last14 = { from: addDaysKey(today, -13), to: today };
  return (
    <div>
      <PageHeader back="/activities/" eyebrow="Time tracking" title={<>Mon <em className="text-[var(--accent-deep)]">temps</em></>} />
      <div className="mb-4 grid grid-cols-2 gap-2">
        <Button onClick={pick}><Play size={14} fill="currentColor" /> Chrono</Button>
        <Button variant="soft" onClick={() => setAdding(true)}><Plus size={15} /> Séance passée</Button>
      </div>
      <div className="-mx-5 mb-5 flex gap-2 overflow-x-auto px-5 no-scrollbar">
        <Chip active={filter === "all"} onClick={() => router.replace("/time/", { scroll: false })}>Toutes</Chip>
        {data.activities.map((a) => <Chip key={a.id} active={filter === a.id} color={a.color} onClick={() => router.replace(`/time/?a=${a.id}`, { scroll: false })}>{a.name.replace(/^My /, "")}</Chip>)}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Metric label="Aujourd’hui" value={fmtDuration(tot({ from: today, to: today }), { compact: true })} tint="#F8E9EB" />
        <Metric label="Cette semaine" value={fmtDuration(tot(rangeFor("week", today)), { compact: true })} tint="#F4EBDD" />
        <Metric label="Ce mois" value={fmtHours(tot(rangeFor("month", today)))} tint="#EDF1EA" />
        <Metric label={`Année ${data.profile.year}`} value={fmtHours(tot(year))} tint="#EFE9F5" />
      </div>
      {sessions.length === 0 ? <div className="mt-6"><EmptyState illustration="cup" title="Aucune séance" text="Lance un chrono depuis une tâche ou ajoute une séance passée : date, heure, durée réelle." /></div> : (
        <>
          <Card className="mt-4" eyebrow="14 derniers jours" title="Rythme"><TimeBars data={data} rows={timeSeries(sub, last14, "day")} /></Card>
          {filter === "all" && <Card className="mt-4" eyebrow="Depuis le début" title="Par activité · temps moyen par séance"><TimeDistribution data={data} range={{ from: "1900-01-01", to: "2999-12-31" }} /></Card>}
          <Section title="Historique">
            <div className="space-y-5">
              {dates.map((d) => {
                const day = sessions.filter((s) => s.date === d);
                return (
                  <div key={d}>
                    <div className="mb-2 flex justify-between px-1"><p className="text-[13px] font-semibold text-cocoa">{longDate(d)}</p><p className="text-[13px] font-semibold text-ink">{fmtDuration(sumSeconds(day))}</p></div>
                    <SessionList data={data} sessions={day} />
                  </div>
                );
              })}
            </div>
            {[...new Set(sessions.map((s) => s.date))].length > limit && <Button variant="outline" className="mt-4 w-full" onClick={() => setLimit(limit + 30)}>Voir plus</Button>}
          </Section>
        </>
      )}
      <SessionSheet open={adding} onClose={() => setAdding(false)} activityId={filter !== "all" ? filter : undefined} />
    </div>
  );
}
