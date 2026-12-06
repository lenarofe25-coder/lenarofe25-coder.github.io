"use client";
import { AnimatePresence, motion } from "motion/react";
import { Check, Headphones, Mic, Pause, PenLine, Play, Square, X } from "lucide-react";
import { useLiveQuery } from "dexie-react-hooks";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { db } from "@/lib/db";
import { fmtClock, fmtDuration } from "@/lib/dates";
import { cancelTimer, elapsedMs, finishTimer, pauseTimer, resumeTimer, startTimer } from "@/lib/timer";
import { useTimer } from "@/lib/data";
import { chartColor } from "@/lib/colors";
import type { RefType, TimeSession } from "@/lib/types";
import { Sheet } from "./ui/sheet";
import { Button } from "./ui/button";
import { useFeedback } from "./ui/feedback";
import { ActivityIcon } from "./glyphs";
import { ReadingLogSheet } from "./forms/reading";
import { KnitLogSheet } from "./forms/knitting";
import { StudyLogSheet } from "./forms/study";
import { ListeningSheet, SpeakingSheet, WritingSheet } from "./forms/english";

interface StartOpts { activityId: string; label: string; taskId?: string; refType?: RefType; refId?: string }
const Ctx = createContext<{ start: (o: StartOpts) => Promise<void>; open: () => void; pick: () => void } | null>(null);
export const useTimerControls = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error("TimerProvider manquant");
  return c;
};

function useTick(active: boolean) {
  const [, setN] = useState(0);
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setN((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [active]);
}

type Follow = { session: TimeSession; kind: string; form?: "reading" | "knit" | "study" | "listening" | "speaking" | "writing" };

export function TimerProvider({ children }: { children: ReactNode }) {
  const timer = useTimer();
  const { toast, confirm } = useFeedback();
  const [sheet, setSheet] = useState(false);
  const [picker, setPicker] = useState(false);
  const [follow, setFollow] = useState<Follow | null>(null);
  const activities = useLiveQuery(() => db.activities.orderBy("order").toArray(), []) ?? [];
  const activity = activities.find((a) => a.id === timer?.activityId);
  useTick(!!timer?.runningSince);
  const ms = timer ? elapsedMs(timer) : 0;

  // titre de l'onglet pendant le chronométrage
  useEffect(() => {
    if (!timer) { document.title = "MY YEAR 2027"; return; }
    document.title = `${timer.runningSince ? "●" : "❚❚"} ${fmtClock(ms)} · ${timer.label}`;
  }, [timer, ms]);

  const start = useCallback(async (o: StartOpts) => {
    try {
      await startTimer(o);
      setSheet(true);
    } catch (e) {
      toast((e as Error).message, "error");
      setSheet(true);
    }
  }, [toast]);

  const finish = async () => {
    const s = await finishTimer();
    setSheet(false);
    if (!s) { toast("Séance trop courte (moins de 30 s) : non enregistrée.", "info"); return; }
    const act = activities.find((a) => a.id === s.activityId);
    toast(`Séance enregistrée · ${fmtDuration(s.seconds)}`);
    if (act && act.kind !== "custom") setFollow({ session: s, kind: act.kind });
  };

  const cancel = async () => {
    if (await confirm({ title: "Abandonner la séance ?", message: "Le temps chronométré ne sera pas enregistré.", confirm: "Abandonner", danger: true })) {
      await cancelTimer();
      setSheet(false);
    }
  };

  const minutes = follow ? Math.max(1, Math.round(follow.session.seconds / 60)) : undefined;

  return (
    <Ctx.Provider value={{ start, open: () => setSheet(true), pick: () => setPicker(true) }}>
      {children}

      {/* Mini-lecteur flottant */}
      <AnimatePresence>
        {timer && !sheet && (
          <motion.button
            key="dock"
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            onClick={() => setSheet(true)}
            className="glass fixed inset-x-3 bottom-[calc(var(--nav-h)+var(--safe-bottom)+0.75rem)] z-[60] mx-auto flex max-w-md items-center gap-3 rounded-full border border-line py-2 pl-2 pr-4 text-left shadow-[var(--shadow-lift)] lg:bottom-6 lg:left-auto lg:right-6 lg:mx-0 lg:w-[22rem]"
            aria-label="Ouvrir le minuteur"
          >
            <span className="relative grid h-11 w-11 place-items-center rounded-full text-ink" style={{ background: activity?.color ?? "var(--accent)" }}>
              <ActivityIcon icon={activity?.icon ?? "sparkles"} size={20} />
              {timer.runningSince && <span className="absolute -right-0.5 -top-0.5 h-3 w-3 animate-pulse rounded-full border-2 border-paper bg-[#D9688F]" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-semibold text-cocoa">{timer.label}</span>
              <span className="block font-display text-xl font-medium tabular-nums leading-none text-ink">{fmtClock(ms)}</span>
            </span>
            <span className="text-xs font-semibold text-muted">{timer.runningSince ? "En cours" : "En pause"}</span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Minuteur plein écran */}
      <Sheet open={sheet && !!timer} onClose={() => setSheet(false)} size="sm">
        {timer && (
          <div className="flex flex-col items-center pb-2 pt-4 text-center">
            <span className="grid h-16 w-16 place-items-center rounded-full text-ink" style={{ background: activity?.color }}><ActivityIcon icon={activity?.icon ?? "sparkles"} size={30} /></span>
            <p className="eyebrow mt-4">{activity?.name}</p>
            {timer.label !== activity?.name && <p className="mt-1 max-w-xs font-display text-2xl font-medium text-ink">{timer.label}</p>}
            <ClockFace ms={ms} running={!!timer.runningSince} color={chartColor(activity)} />
            <p className="text-sm text-muted">Commencée à {new Date(timer.startedAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</p>
            <div className="mt-6 grid w-full grid-cols-2 gap-3">
              {timer.runningSince ? (
                <Button variant="soft" size="lg" onClick={() => pauseTimer()}><Pause size={18} fill="currentColor" /> Pause</Button>
              ) : (
                <Button variant="accent" size="lg" onClick={() => resumeTimer()}><Play size={18} fill="currentColor" /> Reprendre</Button>
              )}
              <Button size="lg" onClick={finish}><Square size={15} fill="currentColor" /> Terminer</Button>
            </div>
            <button onClick={cancel} className="mt-4 inline-flex items-center gap-1 text-[13px] font-semibold text-muted hover:text-cocoa"><X size={14} /> Abandonner sans enregistrer</button>
            <p className="mt-3 text-xs text-muted">Tu peux fermer l’application : le chronomètre continue.</p>
          </div>
        )}
      </Sheet>

      {/* Choix d'une activité pour démarrer */}
      <Sheet open={picker} onClose={() => setPicker(false)} title="Démarrer un chrono" subtitle="Sur quoi travailles-tu ?" size="sm">
        <div className="grid grid-cols-2 gap-3 pt-1">
          {activities.filter((a) => !a.archived).map((a) => (
            <button key={a.id} onClick={() => { setPicker(false); start({ activityId: a.id, label: a.name }); }}
              className="tap flex flex-col items-start gap-6 rounded-3xl p-4 text-left text-ink" style={{ background: a.color }}>
              <ActivityIcon icon={a.icon} size={26} />
              <span className="text-sm font-semibold leading-tight">{a.name}</span>
            </button>
          ))}
        </div>
      </Sheet>

      {/* Après la séance : compléter le journal correspondant */}
      <Sheet open={!!follow && !follow.form} onClose={() => setFollow(null)} title="Séance enregistrée" subtitle={follow ? `${fmtDuration(follow.session.seconds)} · ${follow.session.note ?? ""}` : undefined} size="sm">
        {follow && (
          <div className="space-y-3 pt-1">
            <p className="text-[15px] text-cocoa">Veux-tu compléter ton journal ? Le temps est déjà compté, il ne sera pas ajouté deux fois.</p>
            {follow.kind === "reading" && <Button className="w-full" size="lg" onClick={() => setFollow({ ...follow, form: "reading" })}>Noter les pages lues</Button>}
            {follow.kind === "knitting" && <Button className="w-full" size="lg" onClick={() => setFollow({ ...follow, form: "knit" })}>Noter ma progression</Button>}
            {follow.kind === "study" && <Button className="w-full" size="lg" onClick={() => setFollow({ ...follow, form: "study" })}>Détailler la séance de révision</Button>}
            {follow.kind === "english" && (
              <div className="grid grid-cols-3 gap-2">
                <Button variant="soft" className="h-auto flex-col py-3" onClick={() => setFollow({ ...follow, form: "listening" })}><Headphones size={18} /> Écoute</Button>
                <Button variant="soft" className="h-auto flex-col py-3" onClick={() => setFollow({ ...follow, form: "speaking" })}><Mic size={18} /> Oral</Button>
                <Button variant="soft" className="h-auto flex-col py-3" onClick={() => setFollow({ ...follow, form: "writing" })}><PenLine size={18} /> Écrit</Button>
              </div>
            )}
            <Button variant="ghost" className="w-full" onClick={() => setFollow(null)}><Check size={16} /> C’est tout pour cette fois</Button>
          </div>
        )}
      </Sheet>
      <ReadingLogSheet open={follow?.form === "reading"} onClose={() => setFollow(null)} sessionId={follow?.session.id} minutes={minutes} bookId={follow?.session.refType === "book" ? follow.session.refId : undefined} date={follow?.session.date} />
      <KnitLogSheet open={follow?.form === "knit"} onClose={() => setFollow(null)} sessionId={follow?.session.id} minutes={minutes} projectId={follow?.session.refType === "knit" ? follow.session.refId : undefined} />
      <StudyLogSheet open={follow?.form === "study"} onClose={() => setFollow(null)} sessionId={follow?.session.id} minutes={minutes}
        subjectId={follow?.session.refType === "subject" ? follow.session.refId : undefined} chapterId={follow?.session.refType === "chapter" ? follow.session.refId : undefined} />
      <ListeningSheet open={follow?.form === "listening"} onClose={() => setFollow(null)} sessionId={follow?.session.id} minutes={minutes} />
      <SpeakingSheet open={follow?.form === "speaking"} onClose={() => setFollow(null)} sessionId={follow?.session.id} minutes={minutes} />
      <WritingSheet open={follow?.form === "writing"} onClose={() => setFollow(null)} sessionId={follow?.session.id} minutes={minutes} />
    </Ctx.Provider>
  );
}

function ClockFace({ ms, running, color }: { ms: number; running: boolean; color: string }) {
  const sec = (ms / 1000) % 60;
  const r = 88, c = 2 * Math.PI * r;
  return (
    <div className="relative my-6 grid h-[210px] w-[210px] place-items-center">
      <svg width="210" height="210" className="absolute inset-0 -rotate-90">
        <circle cx="105" cy="105" r={r} fill="none" stroke="#F4EBDD" strokeWidth="6" />
        <circle cx="105" cy="105" r={r} fill="none" stroke={color} strokeWidth="6" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c - (sec / 60) * c} style={{ transition: "stroke-dashoffset 1s linear" }} />
        {Array.from({ length: 60 }, (_, i) => (
          <line key={i} x1="105" y1="8" x2="105" y2={i % 5 ? 11 : 14} stroke="#D8CBBE" strokeWidth="1" transform={`rotate(${i * 6} 105 105)`} />
        ))}
      </svg>
      <div>
        <p className="font-display text-[3.4rem] font-medium leading-none tabular-nums text-ink">{fmtClock(ms)}</p>
        <p className={`mt-1 text-xs font-semibold uppercase tracking-[0.2em] ${running ? "text-[#B05A78]" : "text-muted"}`}>{running ? "En cours" : "En pause"}</p>
      </div>
    </div>
  );
}
