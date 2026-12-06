"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Award, Check, Flame, Pencil, Plus } from "lucide-react";
import { useAppData } from "@/lib/data";
import { addDaysKey, daysIn, isoDay, MONTHS, rangeFor, todayKey, WEEKDAYS, longDate } from "@/lib/dates";
import { habitStats, isDue, monthlyHabitRates, toggleHabit } from "@/lib/habits";
import type { Habit } from "@/lib/types";
import { HabitSheet } from "@/components/forms/planner";
import { EmptyState, Loading, PageHeader, Section } from "@/components/ui/layout";
import { Button } from "@/components/ui/button";
import { Ring } from "@/components/ui/progress";
import { Card } from "@/components/stats-blocks";
import { SimpleBars } from "@/components/charts";
import { cn } from "@/lib/cn";

const FREQ = (h: Habit) => h.frequency.type === "daily" ? "Chaque jour actif" : h.frequency.type === "weekly" ? `${h.frequency.times} fois / semaine` : h.frequency.days.map((d) => WEEKDAYS[d - 1].short).join(" · ");

export default function HabitsPage() {
  const data = useAppData();
  const [edit, setEdit] = useState<{ h?: Habit } | null>(null);
  if (!data) return <Loading />;
  const today = todayKey();
  const habits = data.habits.filter((h) => !h.archived);
  const week = daysIn(rangeFor("week", today));
  const month = rangeFor("month", today);
  const doneSet = new Set(data.habitLogs.map((l) => `${l.habitId}|${l.date}`));
  const rest = data.profile.restDays;
  const rates = monthlyHabitRates(habits, data.habitLogs, rest, Number(today.slice(0, 4)));

  return (
    <div>
      <PageHeader back="/activities/" eyebrow="Habit tracker" title={<>Mes <em className="text-[var(--accent-deep)]">habitudes</em></>}
        action={<Button size="icon" variant="accent" aria-label="Nouvelle habitude" onClick={() => setEdit({})}><Plus size={20} /></Button>} />
      <p className="-mt-2 mb-5 text-sm text-muted">Les jours de repos ({rest.map((d) => WEEKDAYS[d - 1].long.toLowerCase()).join(", ") || "aucun"}) ne cassent jamais tes séries.</p>
      {habits.length === 0 ? <EmptyState illustration="flowers" title="Aucune habitude" text="Crée une habitude : un objectif, une fréquence, une couleur." action={<Button onClick={() => setEdit({})}><Plus size={16} /> Créer</Button>} /> : (
        <>
          {/* Semaine en cours */}
          <div className="paper overflow-x-auto p-4 no-scrollbar">
            <table className="w-full min-w-[22rem] border-separate border-spacing-y-2">
              <thead>
                <tr>
                  <th className="text-left text-[11px] font-semibold uppercase tracking-wider text-muted">Cette semaine</th>
                  {week.map((d, i) => <th key={d} className={cn("w-9 text-center text-[11px] font-semibold", d === today ? "text-ink" : "text-muted")}>{WEEKDAYS[i].letter}</th>)}
                </tr>
              </thead>
              <tbody>
                {habits.map((h) => (
                  <tr key={h.id}>
                    <td className="max-w-[9rem] truncate pr-2 text-[13px] font-semibold text-cocoa">{h.name}</td>
                    {week.map((d) => {
                      const due = isDue(h, d, rest);
                      const done = doneSet.has(`${h.id}|${d}`);
                      const future = d > today;
                      return (
                        <td key={d} className="text-center">
                          <button disabled={future} onClick={() => toggleHabit(h.id, d)} aria-label={`${h.name}, ${longDate(d)} : ${done ? "fait" : "à faire"}`}
                            className={cn("tap mx-auto grid h-8 w-8 place-items-center rounded-full border-2 disabled:opacity-40", !due && !done && "border-dashed")}
                            style={{ borderColor: due || done ? h.color : "#EADFD3", background: done ? h.color : "transparent" }}>
                            {done && <Check size={14} strokeWidth={3} className="text-ink" />}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Section title="Détails">
            <div className="grid gap-3 lg:grid-cols-2">
              {habits.map((h, i) => {
                const s = habitStats(h, data.habitLogs, rest, month);
                const last = Array.from({ length: 35 }, (_, k) => addDaysKey(today, k - 34));
                const act = data.activities.find((a) => a.id === h.activityId);
                return (
                  <motion.div key={h.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }} className="paper p-4">
                    <div className="flex items-start gap-3">
                      <Ring value={s.rate * 100} size={58} stroke={5} color={h.color}><span className="text-[12px] font-bold text-ink">{Math.round(s.rate * 100)}%</span></Ring>
                      <div className="min-w-0 flex-1">
                        <p className="font-display text-xl font-medium leading-tight text-ink">{h.name}</p>
                        <p className="text-[12px] text-muted">{h.goal}{h.goal ? " · " : ""}{FREQ(h)}{h.time ? ` · ${h.time}` : ""}{h.duration ? ` · ${h.duration} min` : ""}</p>
                        {act && <p className="text-[12px] text-muted">{act.name}</p>}
                      </div>
                      <button onClick={() => setEdit({ h })} aria-label="Modifier" className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-cream"><Pencil size={15} /></button>
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-2xl bg-cream py-2"><p className="flex items-center justify-center gap-1 font-display text-xl text-ink"><Flame size={14} className="text-powder-deep" />{s.streak}</p><p className="text-[10.5px] text-muted">série ({s.unit})</p></div>
                      <div className="rounded-2xl bg-cream py-2"><p className="flex items-center justify-center gap-1 font-display text-xl text-ink"><Award size={14} className="text-sand-deep" />{s.best}</p><p className="text-[10.5px] text-muted">meilleure série</p></div>
                      <div className="rounded-2xl bg-cream py-2"><p className="font-display text-xl text-ink">{s.total}</p><p className="text-[10.5px] text-muted">réalisations</p></div>
                    </div>
                    <div className="mt-3 grid grid-cols-[repeat(35,minmax(0,1fr))] gap-[3px]" aria-label="35 derniers jours">
                      {last.map((d) => {
                        const done = doneSet.has(`${h.id}|${d}`);
                        const due = isDue(h, d, rest);
                        return <span key={d} title={longDate(d)} className="aspect-square rounded-[3px]" style={{ background: done ? h.color : due && d < today ? "#EADFD3" : "#F6F0E8", outline: d === today ? "1px solid #705D4C" : undefined }} />;
                      })}
                    </div>
                    <p className="mt-1.5 text-[11px] text-muted">35 derniers jours · ce mois : {s.done}/{s.expected}</p>
                  </motion.div>
                );
              })}
            </div>
          </Section>
          <Section title="Progression mensuelle">
            <Card>{rates.some((r) => r.expected) ? <SimpleBars data={rates.map((r) => ({ label: MONTHS[r.month].slice(0, 1), value: r.rate == null ? 0 : Math.round(r.rate * 100) }))} color="#B97389" name="Taux de réalisation" format={(v) => `${v}%`} /> : <p className="text-sm text-muted">Le taux mensuel apparaîtra au fil des jours.</p>}</Card>
          </Section>
          <p className="mt-4 text-center text-xs text-muted">Aujourd’hui ({WEEKDAYS[isoDay(today) - 1].long.toLowerCase()}){rest.includes(isoDay(today)) ? " est un jour de repos." : "."}</p>
        </>
      )}
      <HabitSheet open={!!edit} onClose={() => setEdit(null)} habit={edit?.h} />
    </div>
  );
}
