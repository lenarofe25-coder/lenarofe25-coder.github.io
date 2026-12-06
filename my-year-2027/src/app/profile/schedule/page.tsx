"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Coffee, Plus, RotateCcw } from "lucide-react";
import { useAppData } from "@/lib/data";
import { db } from "@/lib/db";
import { fmtDuration, WEEKDAYS } from "@/lib/dates";
import { regenerateFromToday } from "@/lib/planner";
import { defaultSchedule } from "@/lib/seed";
import type { ScheduleEntry } from "@/lib/types";
import { ScheduleEntrySheet } from "@/components/forms/planner";
import { Loading, PageHeader } from "@/components/ui/layout";
import { Button } from "@/components/ui/button";
import { useFeedback } from "@/components/ui/feedback";
import { ActivityIcon } from "@/components/glyphs";

export default function SchedulePage() {
  const data = useAppData();
  const { confirm, toast } = useFeedback();
  const [edit, setEdit] = useState<{ e?: ScheduleEntry; weekday?: number } | null>(null);
  if (!data) return <Loading />;
  const total = data.schedule.reduce((a, e) => a + e.duration, 0);
  return (
    <div>
      <PageHeader back="/profile/" eyebrow="Gestion du planning" title={<>Ma semaine <em className="text-[var(--accent-deep)]">type</em></>} subtitle={`${data.schedule.length} séances · ${fmtDuration(total * 60)} prévues par semaine. Les modifications s’appliquent à partir d’aujourd’hui ; les tâches déjà faites ou modifiées ne bougent pas.`} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {WEEKDAYS.map((w, i) => {
          const entries = data.schedule.filter((e) => e.weekday === w.iso).sort((a, b) => (a.startTime ?? "99").localeCompare(b.startTime ?? "99") || a.order - b.order);
          const rest = data.profile.restDays.includes(w.iso);
          return (
            <motion.section key={w.iso} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }} className="paper p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-display text-2xl font-medium text-ink">{w.long}</h2>
                {rest && <span className="rounded-full bg-lavender/60 px-2.5 py-1 text-[11px] font-semibold text-cocoa">Repos</span>}
              </div>
              {entries.length === 0 ? (
                <div className="flex items-center gap-2 rounded-2xl bg-cream px-3 py-3 text-sm text-muted"><Coffee size={16} /> {rest ? "Repos complet" : "Aucune séance"}</div>
              ) : (
                <ul className="space-y-2">
                  {entries.map((e) => {
                    const a = data.activities.find((x) => x.id === e.activityId);
                    return (
                      <li key={e.id}>
                        <button onClick={() => setEdit({ e })} className="tap flex w-full items-center gap-3 rounded-2xl p-2.5 text-left" style={{ background: `color-mix(in oklab, ${a?.color ?? "#EADFD3"} 40%, #FFFDFA)` }}>
                          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-paper/70"><ActivityIcon icon={a?.icon ?? "sparkles"} size={17} /></span>
                          <span className="min-w-0 flex-1"><span className="block truncate text-[14px] font-semibold text-ink">{e.title}</span><span className="block text-[12px] text-cocoa">{e.startTime ? `${e.startTime} · ` : ""}{fmtDuration(e.duration * 60)}</span></span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              <button onClick={() => setEdit({ weekday: w.iso })} className="tap mt-2 flex h-10 w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-line text-[13px] font-semibold text-muted hover:bg-cream"><Plus size={15} /> Ajouter une séance</button>
            </motion.section>
          );
        })}
      </div>
      <Button variant="ghost" className="mt-6 w-full" onClick={async () => {
        if (!(await confirm({ title: "Revenir au planning d’origine ?", message: "Lun/Mer/Ven : anglais et lecture · Mar/Jeu : révisions BTS et tricot · week-end : repos.", confirm: "Restaurer" }))) return;
        await db.transaction("rw", db.schedule, async () => { await db.schedule.clear(); await db.schedule.bulkAdd(defaultSchedule()); });
        await regenerateFromToday();
        toast("Planning d’origine restauré");
      }}><RotateCcw size={15} /> Restaurer le planning d’origine</Button>
      <ScheduleEntrySheet open={!!edit} onClose={() => setEdit(null)} entry={edit?.e} weekday={edit?.weekday} />
    </div>
  );
}
