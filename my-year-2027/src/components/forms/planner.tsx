"use client";
import { useLiveQuery } from "dexie-react-hooks";
import { CalendarArrowUp } from "lucide-react";
import { db, stamp, touch } from "@/lib/db";
import { addDaysKey, todayKey, WEEKDAYS } from "@/lib/dates";
import { addTask, deleteScheduleEntry, deleteTask, postponeTask, saveScheduleEntry, updateTask } from "@/lib/planner";
import { addManualSession, deleteSession, updateSession } from "@/lib/timer";
import { PALETTE } from "@/lib/colors";
import type { Activity, Frequency, Habit, ScheduleEntry, Task, TimeSession } from "@/lib/types";
import { Sheet } from "../ui/sheet";
import { Button } from "../ui/button";
import { ColorPicker, Field, Input, NumberInput, Segmented, Select, Textarea } from "../ui/fields";
import { useFeedback } from "../ui/feedback";
import { ActivityIcon, ICON_CHOICES } from "../glyphs";
import { FormFooter, Grid, Stack, num, useDraft } from "./common";

function ActivitySelect({ value, onChange, allowNone }: { value: string; onChange: (v: string) => void; allowNone?: boolean }) {
  const activities = useLiveQuery(() => db.activities.orderBy("order").toArray(), []) ?? [];
  return (
    <Select value={value} onChange={(e) => onChange(e.target.value)}>
      {allowNone && <option value="">Aucune activité</option>}
      {!allowNone && !value && <option value="">Choisir…</option>}
      {activities.filter((a) => !a.archived || a.id === value).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
    </Select>
  );
}

const DURATIONS = [15, 20, 30, 45, 60, 90];
function DurationField({ value, onChange, label = "Durée prévue (min)" }: { value: number | ""; onChange: (v: number | "") => void; label?: string }) {
  return (
    <Field label={label}>
      <div className="mb-2 flex flex-wrap gap-1.5">
        {DURATIONS.map((d) => <button key={d} type="button" onClick={() => onChange(d)} className={`tap h-8 rounded-full px-3 text-xs font-semibold ${value === d ? "bg-[var(--accent)] text-ink" : "bg-cream text-muted"}`}>{d < 60 ? `${d} min` : `${d / 60} h${d % 60 ? "30" : ""}`}</button>)}
      </div>
      <NumberInput value={value} onChange={onChange} />
    </Field>
  );
}

/** Tâche du jour : créer, modifier, déplacer (changer la date), reporter, supprimer. */
export function TaskSheet({ open, onClose, task, date }: { open: boolean; onClose: () => void; task?: Task; date?: string }) {
  const { toast } = useFeedback();
  const { draft, set, errors, setErrors } = useDraft(() => ({
    title: task?.title ?? "", date: task?.date ?? date ?? todayKey(), activityId: task?.activityId ?? "", startTime: task?.startTime ?? "",
    duration: (task?.duration ?? 30) as number | "", note: task?.note ?? "",
  }), open);
  const save = async () => {
    const e: Record<string, string> = {};
    if (!draft.title.trim()) e.title = "Donne un titre à la tâche.";
    if (!draft.date) e.date = "Choisis une date.";
    setErrors(e);
    if (Object.keys(e).length) return;
    const data = { title: draft.title.trim(), date: draft.date, activityId: draft.activityId || undefined, startTime: draft.startTime || undefined, duration: num(draft.duration), note: draft.note || undefined };
    if (task) {
      await updateTask(task.id, data);
      toast(task.date !== data.date ? "Tâche déplacée" : "Tâche modifiée");
    } else {
      await addTask(data);
      toast("Tâche ajoutée");
    }
    onClose();
  };
  const postpone = async (to: string) => {
    if (!task) return;
    await postponeTask(task.id, to);
    toast("Tâche reportée");
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title={task ? "Modifier la tâche" : "Tâche exceptionnelle"}
      footer={<FormFooter onSave={save} onDelete={task ? async () => { await deleteTask(task.id); toast("Tâche supprimée"); onClose(); } : undefined} deleteLabel="cette tâche" />}>
      <Stack>
        <Field label="Titre" error={errors.title}><Input value={draft.title} onChange={(e) => set("title", e.target.value)} placeholder="Préparer l’oral, finir le chapitre 3…" /></Field>
        <Field label="Activité"><ActivitySelect value={draft.activityId} onChange={(v) => set("activityId", v)} allowNone /></Field>
        <Grid>
          <Field label={task ? "Date (déplacer)" : "Date"} error={errors.date}><Input type="date" value={draft.date} onChange={(e) => set("date", e.target.value)} /></Field>
          <Field label="Heure"><Input type="time" value={draft.startTime} onChange={(e) => set("startTime", e.target.value)} /></Field>
        </Grid>
        <DurationField value={draft.duration} onChange={(v) => set("duration", v)} />
        <Field label="Note"><Textarea value={draft.note} onChange={(e) => set("note", e.target.value)} className="min-h-[70px]" /></Field>
        {task && task.status !== "done" && (
          <div className="rounded-3xl bg-cream p-4">
            <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-cocoa"><CalendarArrowUp size={16} /> Reporter cette tâche</p>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => postpone(addDaysKey(task.date, 1))}>Au lendemain</Button>
              <Button variant="outline" size="sm" onClick={() => postpone(addDaysKey(task.date, 7))}>Dans une semaine</Button>
              <label className="inline-flex h-9 items-center gap-2 rounded-full border border-line bg-paper px-3 text-[13px] font-semibold text-cocoa">
                Autre date
                <input type="date" className="w-[8.5rem] bg-transparent text-[13px]" min={addDaysKey(task.date, 1)} onChange={(e) => e.target.value && postpone(e.target.value)} />
              </label>
            </div>
          </div>
        )}
      </Stack>
    </Sheet>
  );
}

/** Séance de temps passée (ajout manuel) ou modification d'une séance existante. */
export function SessionSheet({ open, onClose, session, activityId, date }: { open: boolean; onClose: () => void; session?: TimeSession; activityId?: string; date?: string }) {
  const { toast } = useFeedback();
  const { draft, set, errors, setErrors } = useDraft(() => ({
    activityId: session?.activityId ?? activityId ?? "", date: session?.date ?? date ?? todayKey(),
    startTime: session ? new Date(session.start).toTimeString().slice(0, 5) : "", minutes: (session ? Math.round(session.seconds / 60) : "") as number | "", note: session?.note ?? "",
  }), open);
  const save = async () => {
    const e: Record<string, string> = {};
    if (!draft.activityId) e.activityId = "Choisis une activité.";
    if (!(num(draft.minutes) > 0)) e.minutes = "Indique une durée.";
    if (num(draft.minutes) > 16 * 60) e.minutes = "Durée trop longue (16 h max).";
    if (draft.date > todayKey()) e.date = "On ne peut pas enregistrer une séance dans le futur.";
    setErrors(e);
    if (Object.keys(e).length) return;
    if (session) await updateSession(session.id, { ...draft, minutes: num(draft.minutes), startTime: draft.startTime || undefined });
    else await addManualSession({ ...draft, minutes: num(draft.minutes), startTime: draft.startTime || undefined });
    toast(session ? "Séance modifiée" : "Séance ajoutée");
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title={session ? "Modifier la séance" : "Ajouter une séance passée"} subtitle={session?.logId ? "Cette séance est liée à une entrée de journal." : undefined}
      footer={<FormFooter onSave={save} onDelete={session ? async () => { await deleteSession(session.id); toast("Séance supprimée"); onClose(); } : undefined} deleteLabel="cette séance" />}>
      <Stack>
        <Field label="Activité" error={errors.activityId}><ActivitySelect value={draft.activityId} onChange={(v) => set("activityId", v)} /></Field>
        <Grid>
          <Field label="Date" error={errors.date}><Input type="date" value={draft.date} max={todayKey()} onChange={(e) => set("date", e.target.value)} /></Field>
          <Field label="Heure de début"><Input type="time" value={draft.startTime} onChange={(e) => set("startTime", e.target.value)} /></Field>
        </Grid>
        <div>
          <DurationField value={draft.minutes} onChange={(v) => set("minutes", v)} label="Durée réelle (min)" />
          {errors.minutes && <p className="mt-1 text-xs font-medium text-[#B95C5C]">{errors.minutes}</p>}
        </div>
        <Field label="Note"><Input value={draft.note} onChange={(e) => set("note", e.target.value)} /></Field>
      </Stack>
    </Sheet>
  );
}

export function HabitSheet({ open, onClose, habit }: { open: boolean; onClose: () => void; habit?: Habit }) {
  const { toast } = useFeedback();
  const { draft, set, errors, setErrors } = useDraft(() => ({
    name: habit?.name ?? "", goal: habit?.goal ?? "", freqType: habit?.frequency.type ?? ("daily" as Frequency["type"]),
    days: habit?.frequency.type === "weekdays" ? habit.frequency.days : [1, 2, 3, 4, 5],
    times: habit?.frequency.type === "weekly" ? habit.frequency.times : 3,
    color: habit?.color ?? PALETTE[0], activityId: habit?.activityId ?? "", time: habit?.time ?? "", duration: (habit?.duration ?? "") as number | "",
  }), open);
  const save = async () => {
    const e: Record<string, string> = {};
    if (!draft.name.trim()) e.name = "Nom obligatoire.";
    if (draft.freqType === "weekdays" && !draft.days.length) e.days = "Choisis au moins un jour.";
    setErrors(e);
    if (Object.keys(e).length) return;
    const frequency: Frequency = draft.freqType === "daily" ? { type: "daily" } : draft.freqType === "weekdays" ? { type: "weekdays", days: [...draft.days].sort() } : { type: "weekly", times: Math.max(1, Math.min(7, draft.times)) };
    const data = { name: draft.name.trim(), goal: draft.goal, frequency, color: draft.color, activityId: draft.activityId || undefined, time: draft.time || undefined, duration: draft.duration === "" ? undefined : draft.duration };
    if (habit) await db.habits.put(touch({ ...habit, ...data }));
    else await db.habits.add(stamp({ ...data, archived: false, order: await db.habits.count() }) as Habit);
    toast(habit ? "Habitude modifiée" : "Nouvelle habitude");
    onClose();
  };
  const remove = habit ? async () => {
    await db.transaction("rw", [db.habits, db.habitLogs], async () => {
      await db.habitLogs.where("habitId").equals(habit.id).delete();
      await db.habits.delete(habit.id);
    });
    toast("Habitude supprimée");
    onClose();
  } : undefined;
  return (
    <Sheet open={open} onClose={onClose} title={habit ? "Modifier l’habitude" : "Nouvelle habitude"}
      footer={<FormFooter onSave={save} onDelete={remove} deleteLabel="cette habitude et tout son historique" />}>
      <Stack>
        <Field label="Habitude" error={errors.name}><Input value={draft.name} onChange={(e) => set("name", e.target.value)} placeholder="Lire 20 minutes" /></Field>
        <Field label="Objectif"><Input value={draft.goal} onChange={(e) => set("goal", e.target.value)} placeholder="20 minutes, 5 mots, 1 séance…" /></Field>
        <Field label="Fréquence">
          <Segmented value={draft.freqType} onChange={(v) => set("freqType", v)} options={[{ value: "daily", label: "Chaque jour" }, { value: "weekdays", label: "Certains jours" }, { value: "weekly", label: "X / semaine" }]} size="sm" />
        </Field>
        {draft.freqType === "daily" && <p className="-mt-2 text-xs text-muted">Les jours de repos ne sont jamais comptés comme manqués.</p>}
        {draft.freqType === "weekdays" && (
          <div>
            <div className="grid grid-cols-7 gap-1.5">
              {WEEKDAYS.map((w) => {
                const on = draft.days.includes(w.iso);
                return <button key={w.iso} type="button" onClick={() => set("days", on ? draft.days.filter((d) => d !== w.iso) : [...draft.days, w.iso])} className={`tap h-11 rounded-2xl text-[13px] font-semibold ${on ? "text-ink" : "bg-cream text-muted"}`} style={on ? { background: draft.color } : undefined}>{w.short}</button>;
              })}
            </div>
            {errors.days && <p className="mt-1 text-xs text-[#B95C5C]">{errors.days}</p>}
          </div>
        )}
        {draft.freqType === "weekly" && (
          <Field label={`${draft.times} fois par semaine`}><input type="range" min={1} max={7} value={draft.times} onChange={(e) => set("times", Number(e.target.value))} className="w-full" /></Field>
        )}
        <Field label="Couleur"><ColorPicker value={draft.color} onChange={(c) => set("color", c)} /></Field>
        <Field label="Activité associée"><ActivitySelect value={draft.activityId} onChange={(v) => set("activityId", v)} allowNone /></Field>
        <Grid>
          <Field label="Heure (facultatif)"><Input type="time" value={draft.time} onChange={(e) => set("time", e.target.value)} /></Field>
          <Field label="Durée (facultatif)"><NumberInput value={draft.duration} onChange={(v) => set("duration", v)} placeholder="min" /></Field>
        </Grid>
      </Stack>
    </Sheet>
  );
}

export function ScheduleEntrySheet({ open, onClose, entry, weekday }: { open: boolean; onClose: () => void; entry?: ScheduleEntry; weekday?: number }) {
  const { toast } = useFeedback();
  const activities = useLiveQuery(() => db.activities.toArray(), []) ?? [];
  const { draft, set, setDraft, errors, setErrors } = useDraft(() => ({
    weekday: entry?.weekday ?? weekday ?? 1, activityId: entry?.activityId ?? "", title: entry?.title ?? "", startTime: entry?.startTime ?? "", duration: (entry?.duration ?? 45) as number | "",
  }), open);
  const save = async () => {
    const e: Record<string, string> = {};
    if (!draft.activityId) e.activityId = "Choisis une activité.";
    if (!(num(draft.duration) > 0)) e.duration = "Durée invalide.";
    setErrors(e);
    if (Object.keys(e).length) return;
    const act = activities.find((a) => a.id === draft.activityId);
    await saveScheduleEntry({ id: entry?.id, weekday: draft.weekday, activityId: draft.activityId, title: draft.title.trim() || act?.name || "Séance", startTime: draft.startTime || undefined, duration: num(draft.duration) });
    toast(entry ? (entry.weekday !== draft.weekday ? "Séance déplacée" : "Séance modifiée") : "Séance ajoutée au planning");
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title={entry ? "Modifier la séance" : "Ajouter une séance"} subtitle="Les changements s’appliquent à partir d’aujourd’hui."
      footer={<FormFooter onSave={save} onDelete={entry ? async () => { await deleteScheduleEntry(entry.id); toast("Séance retirée du planning"); onClose(); } : undefined} deleteLabel="cette séance du planning" />}>
      <Stack>
        <Field label="Jour">
          <div className="grid grid-cols-7 gap-1.5">
            {WEEKDAYS.map((w) => <button key={w.iso} type="button" onClick={() => set("weekday", w.iso)} className={`tap h-11 rounded-2xl text-[13px] font-semibold ${draft.weekday === w.iso ? "bg-[var(--accent)] text-ink" : "bg-cream text-muted"}`}>{w.short}</button>)}
          </div>
        </Field>
        <Field label="Activité" error={errors.activityId}>
          <ActivitySelect value={draft.activityId} onChange={(v) => setDraft((d) => ({ ...d, activityId: v, title: d.title || "" }))} />
        </Field>
        <Field label="Intitulé" hint="Par défaut : le nom de l’activité."><Input value={draft.title} onChange={(e) => set("title", e.target.value)} placeholder="Anglais, Lecture…" /></Field>
        <Field label="Heure"><Input type="time" value={draft.startTime} onChange={(e) => set("startTime", e.target.value)} /></Field>
        <DurationField value={draft.duration} onChange={(v) => set("duration", v)} />
      </Stack>
    </Sheet>
  );
}

export function ActivitySheet({ open, onClose, activity }: { open: boolean; onClose: () => void; activity?: Activity }) {
  const { toast } = useFeedback();
  const { draft, set, errors, setErrors } = useDraft(() => ({ name: activity?.name ?? "", color: activity?.color ?? PALETTE[4], icon: activity?.icon ?? "sparkles" }), open);
  const builtin = activity && activity.kind !== "custom";
  const save = async () => {
    if (!draft.name.trim()) return setErrors({ name: "Nom obligatoire." });
    if (activity) await db.activities.put(touch({ ...activity, name: draft.name.trim(), color: draft.color, icon: builtin ? activity.icon : draft.icon }));
    else await db.activities.add(stamp({ name: draft.name.trim(), color: draft.color, icon: draft.icon, kind: "custom" as const, order: await db.activities.count(), archived: false }) as Activity);
    toast(activity ? "Activité modifiée" : "Activité créée");
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title={activity ? "Modifier l’activité" : "Nouvelle activité"} size="sm" footer={<FormFooter onSave={save} />}>
      <Stack>
        <Field label="Nom" error={errors.name}><Input value={draft.name} onChange={(e) => set("name", e.target.value)} placeholder="Yoga, Piano, Dessin…" /></Field>
        <Field label="Couleur"><ColorPicker value={draft.color} onChange={(c) => set("color", c)} /></Field>
        {!builtin && (
          <Field label="Icône">
            <div className="flex flex-wrap gap-2">
              {ICON_CHOICES.map((i) => (
                <button key={i} type="button" onClick={() => set("icon", i)} aria-label={i} className={`tap grid h-11 w-11 place-items-center rounded-2xl ${draft.icon === i ? "text-ink" : "bg-cream text-muted"}`} style={draft.icon === i ? { background: draft.color } : undefined}>
                  <ActivityIcon icon={i} size={20} />
                </button>
              ))}
            </div>
          </Field>
        )}
      </Stack>
    </Sheet>
  );
}
