"use client";
import { AnimatePresence, motion } from "motion/react";
import { Check, Clock, Flame, Pencil, Play, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import type { AppData } from "@/lib/data";
import { fmtDuration, timeOf, todayKey, shortDate } from "@/lib/dates";
import { ensureDay, toggleTask } from "@/lib/planner";
import { isDue, toggleHabit, habitStats } from "@/lib/habits";
import { rangeFor } from "@/lib/dates";
import { chartColor, textColor } from "@/lib/colors";
import type { Habit, Task, TimeSession } from "@/lib/types";
import { cn } from "@/lib/cn";
import { useTimerControls } from "./timer";
import { useFeedback } from "./ui/feedback";
import { ProgressBar } from "./ui/progress";
import { ActivityIcon } from "./glyphs";
import { SessionSheet, TaskSheet } from "./forms/planner";
import { EmptyState } from "./ui/layout";
import { Button } from "./ui/button";

export function dayTasks(d: AppData, date: string) {
  return d.tasks.filter((t) => t.date === date).sort((a, b) => (a.startTime ?? "99").localeCompare(b.startTime ?? "99") || a.order - b.order);
}

export function taskSeconds(d: AppData, taskId: string) {
  return d.sessions.filter((s) => s.taskId === taskId).reduce((a, s) => a + s.seconds, 0);
}

/** Plan du jour : cases à cocher, horaires, activité, progression, chrono. */
export function DayPlan({ data, date, compact }: { data: AppData; date: string; compact?: boolean }) {
  useEffect(() => { ensureDay(date); }, [date]);
  const tasks = dayTasks(data, date);
  const [edit, setEdit] = useState<Task | null>(null);
  const [adding, setAdding] = useState(false);
  const active = tasks.filter((t) => t.status !== "postponed");
  const done = active.filter((t) => t.status === "done").length;
  const isRest = data.profile.restDays.includes(((new Date(date + "T12:00").getDay() + 6) % 7) + 1);
  return (
    <div>
      {active.length > 0 && (
        <div className="mb-4 flex items-center gap-3">
          <ProgressBar value={(done / active.length) * 100} className="flex-1" label="Progression du jour" />
          <span className="text-[13px] font-semibold tabular-nums text-cocoa">{done}/{active.length}</span>
        </div>
      )}
      {tasks.length === 0 ? (
        isRest ? (
          <EmptyState compact illustration="cup" title="Jour de repos" text="Aucune séance prévue : profite, recharge tes batteries. Ce jour ne compte jamais comme raté." action={<Button variant="soft" size="sm" onClick={() => setAdding(true)}><Plus size={15} /> Ajouter quand même</Button>} />
        ) : (
          <EmptyState compact illustration="notebook" title="Rien de prévu" text={date < data.profile.startDate ? "Ce jour est antérieur à tes débuts dans l’application." : "Ajoute une tâche exceptionnelle si tu le souhaites."} action={<Button variant="soft" size="sm" onClick={() => setAdding(true)}><Plus size={15} /> Ajouter une tâche</Button>} />
        )
      ) : (
        <ul className="space-y-2.5">
          <AnimatePresence initial={false}>
            {tasks.map((t) => <TaskRow key={t.id} task={t} data={data} onEdit={() => setEdit(t)} compact={compact} />)}
          </AnimatePresence>
        </ul>
      )}
      {tasks.length > 0 && (
        <button onClick={() => setAdding(true)} className="tap mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-line text-[13px] font-semibold text-muted hover:bg-cream">
          <Plus size={16} /> Tâche exceptionnelle
        </button>
      )}
      <TaskSheet open={!!edit} onClose={() => setEdit(null)} task={edit ?? undefined} />
      <TaskSheet open={adding} onClose={() => setAdding(false)} date={date} />
    </div>
  );
}

function TaskRow({ task, data, onEdit }: { task: Task; data: AppData; onEdit: () => void; compact?: boolean }) {
  const { start } = useTimerControls();
  const { toast } = useFeedback();
  const activity = data.activities.find((a) => a.id === task.activityId);
  const spent = taskSeconds(data, task.id);
  const done = task.status === "done";
  const postponed = task.status === "postponed";
  const pct = task.duration ? Math.min(100, (spent / (task.duration * 60)) * 100) : 0;
  const canTime = !postponed && task.date <= todayKey() && !!activity;
  return (
    <motion.li layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }}
      className={cn("relative overflow-hidden rounded-[1.4rem] border bg-paper p-3 pr-2 transition-colors", done ? "border-transparent bg-cream" : "border-line")}>
      <div className="flex items-center gap-3">
        <button
          onClick={async () => { if (postponed) return; const v = await toggleTask(task.id); if (v) toast("Bravo, c’est fait ✓"); }}
          disabled={postponed}
          aria-label={done ? "Marquer à faire" : "Marquer comme fait"}
          className={cn("tap grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 transition-colors", done ? "border-transparent" : "border-line bg-paper")}
          style={done ? { background: activity?.color ?? "var(--accent)" } : undefined}
        >
          <AnimatePresence>{done && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}><Check size={18} strokeWidth={2.6} className="text-ink" /></motion.span>}</AnimatePresence>
        </button>
        <button onClick={onEdit} className="min-w-0 flex-1 text-left">
          <p className={cn("truncate text-[15px] font-semibold", done || postponed ? "text-muted line-through decoration-1" : "text-ink")}>{task.title}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[12px] text-muted">
            {activity && <span className="inline-flex items-center gap-1 font-semibold" style={{ color: textColor(activity) }}><ActivityIcon icon={activity.icon} size={13} />{activity.name.replace(/^My /, "")}</span>}
            {task.startTime && <span>{task.startTime}</span>}
            <span>{fmtDuration(task.duration * 60)}</span>
            {postponed && task.postponedTo && <span className="font-semibold text-powder-deep">reportée au {shortDate(task.postponedTo)}</span>}
            {task.postponedFrom && <span>reportée du {shortDate(task.postponedFrom)}</span>}
          </p>
        </button>
        {canTime && !done && (
          <button onClick={() => start({ activityId: activity!.id, label: task.title, taskId: task.id })} aria-label={`Démarrer le chrono : ${task.title}`}
            className="tap grid h-10 w-10 shrink-0 place-items-center rounded-full text-ink" style={{ background: activity!.color }}>
            <Play size={15} fill="currentColor" className="ml-0.5" />
          </button>
        )}
        <button onClick={onEdit} aria-label="Modifier" className="grid h-10 w-8 shrink-0 place-items-center rounded-full text-muted hover:text-cocoa"><Pencil size={15} /></button>
      </div>
      {spent > 0 && (
        <div className="mt-2.5 flex items-center gap-2 pl-12 pr-2">
          <ProgressBar value={pct} color={chartColor(activity)} height={5} className="flex-1" />
          <span className="text-[11px] font-semibold tabular-nums text-muted"><Clock size={11} className="mr-0.5 inline" />{fmtDuration(spent)}</span>
        </div>
      )}
    </motion.li>
  );
}

/** Habitudes à cocher pour une date. */
export function HabitChecklist({ data, date, showAll }: { data: AppData; date: string; showAll?: boolean }) {
  const habits = data.habits.filter((h) => !h.archived && (showAll || isDue(h, date, data.profile.restDays)));
  const doneSet = new Set(data.habitLogs.filter((l) => l.date === date).map((l) => l.habitId));
  const future = date > todayKey();
  if (!habits.length) return <p className="rounded-2xl bg-cream px-4 py-3 text-sm text-muted">Aucune habitude prévue ce jour-là.</p>;
  return (
    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
      {habits.map((h) => <HabitPill key={h.id} habit={h} done={doneSet.has(h.id)} data={data} date={date} disabled={future} />)}
    </div>
  );
}

function HabitPill({ habit, done, data, date, disabled }: { habit: Habit; done: boolean; data: AppData; date: string; disabled?: boolean }) {
  const s = habitStats(habit, data.habitLogs, data.profile.restDays, rangeFor("month", date));
  return (
    <button disabled={disabled} onClick={() => toggleHabit(habit.id, date)} aria-pressed={done}
      className={cn("tap flex items-center gap-3 rounded-[1.3rem] border p-2.5 pr-4 text-left disabled:opacity-50", done ? "border-transparent" : "border-line bg-paper")}
      style={done ? { background: `color-mix(in oklab, ${habit.color} 45%, #FFFDFA)` } : undefined}>
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border-2" style={{ borderColor: habit.color, background: done ? habit.color : "transparent" }}>
        {done ? <Check size={18} strokeWidth={2.6} className="text-ink" /> : <span className="h-2 w-2 rounded-full" style={{ background: habit.color }} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-semibold text-ink">{habit.name}</span>
        <span className="block truncate text-[12px] text-muted">{habit.goal}{habit.time ? ` · ${habit.time}` : ""}</span>
      </span>
      {s.streak > 0 && <span className="inline-flex items-center gap-0.5 text-[12px] font-bold text-cocoa"><Flame size={13} className="text-powder-deep" />{s.streak}</span>}
    </button>
  );
}

/** Séances chronométrées / ajoutées d'une journée. */
export function SessionList({ data, sessions, showDate }: { data: AppData; sessions: TimeSession[]; showDate?: boolean }) {
  const [edit, setEdit] = useState<TimeSession | null>(null);
  if (!sessions.length) return <p className="rounded-2xl bg-cream px-4 py-3 text-sm text-muted">Aucune séance enregistrée.</p>;
  return (
    <>
      <ul className="divide-y divide-line/70 overflow-hidden rounded-3xl border border-line bg-paper">
        {sessions.sort((a, b) => b.start.localeCompare(a.start)).map((s) => {
          const a = data.activities.find((x) => x.id === s.activityId);
          return (
            <li key={s.id}>
              <button onClick={() => setEdit(s)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-cream/60">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-ink" style={{ background: a?.color }}><ActivityIcon icon={a?.icon ?? "sparkles"} size={16} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-semibold text-ink">{s.note || a?.name}</span>
                  <span className="block text-[12px] text-muted">
                    {showDate && `${shortDate(s.date)} · `}{timeOf(s.start)} – {timeOf(s.end)} · {s.source === "timer" ? "chronométrée" : s.source === "manual" ? "ajoutée à la main" : "depuis le journal"}
                  </span>
                </span>
                <span className="font-display text-lg font-medium tabular-nums text-ink">{fmtDuration(s.seconds, { compact: true })}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <SessionSheet open={!!edit} onClose={() => setEdit(null)} session={edit ?? undefined} />
    </>
  );
}
