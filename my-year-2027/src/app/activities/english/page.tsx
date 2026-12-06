"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Headphones, Mic, PenLine, Play, Plus, Search, Volume2 } from "lucide-react";
import { useAppData, type AppData } from "@/lib/data";
import { db } from "@/lib/db";
import { fmtDuration, fmtHours, MONTHS, rangeFor, shortDate, todayKey } from "@/lib/dates";
import { englishStats } from "@/lib/stats";
import { applyReview, type Grade, BOX_INTERVALS } from "@/lib/srs";
import { ACTIVITY_IDS } from "@/lib/seed";
import type { Assessment, GrammarLesson, ListeningLog, SpeakingLog, Word, WordStatus, WritingLog } from "@/lib/types";
import { SKILLS } from "@/lib/types";
import { AssessmentSheet, CEFR, GrammarSheet, ListeningSheet, MEDIA_TYPES, SKILL_LABEL, SpeakingSheet, WordSheet, WORD_STATUS, WritingSheet } from "@/components/forms/english";
import { EmptyState, Loading, PageHeader, Tabs } from "@/components/ui/layout";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/fields";
import { ProgressBar } from "@/components/ui/progress";
import { useFeedback } from "@/components/ui/feedback";
import { useTimerControls } from "@/components/timer";
import { Card, Metric } from "@/components/stats-blocks";
import { SimpleBars, SkillsRadar } from "@/components/charts";
import { cn } from "@/lib/cn";

type Tab = "words" | "review" | "grammar" | "listening" | "speaking" | "writing" | "progress";
const LAV = "#8466C2";

export default function EnglishPage() {
  return <Suspense fallback={<Loading />}><English /></Suspense>;
}

function English() {
  const data = useAppData();
  const params = useSearchParams();
  const router = useRouter();
  const tab = (params.get("tab") as Tab) || "words";
  const { start } = useTimerControls();
  if (!data) return <Loading />;
  const due = data.words.filter((w) => w.srs.due <= todayKey()).length;
  const latest = [...data.assessments].sort((a, b) => b.date.localeCompare(a.date))[0];
  return (
    <div>
      <PageHeader back="/activities/" eyebrow="Activité 2" title={<>My English <em className="text-lavender-deep">Journey</em></>}
        action={latest && <span className="grid h-14 w-14 place-items-center rounded-full bg-lavender font-display text-2xl font-medium text-ink" title="Dernier bilan CECRL">{latest.overall}</span>} />
      <div className="mb-5 grid grid-cols-3 gap-2">
        <div className="rounded-[1.4rem] bg-[#EFE9F5] p-3"><p className="font-display text-3xl text-ink">{data.words.length}</p><p className="text-[11.5px] font-semibold text-cocoa">mots</p></div>
        <div className="rounded-[1.4rem] bg-[#EFE9F5] p-3"><p className="font-display text-3xl text-ink">{data.words.filter((w) => w.status === "mastered").length}</p><p className="text-[11.5px] font-semibold text-cocoa">maîtrisés</p></div>
        <button onClick={() => router.replace("/activities/english/?tab=review")} className="tap rounded-[1.4rem] bg-lavender p-3 text-left"><p className="font-display text-3xl text-ink">{due}</p><p className="text-[11.5px] font-semibold text-cocoa">à réviser</p></button>
      </div>
      <Button className="mb-5 w-full" variant="soft" onClick={() => start({ activityId: ACTIVITY_IDS.english, label: "Anglais" })}><Play size={15} fill="currentColor" /> Démarrer une séance d’anglais</Button>
      <Tabs value={tab} onChange={(t) => router.replace(`/activities/english/?tab=${t}`, { scroll: false })} items={[
        { value: "words", label: "Vocabulaire", count: data.words.length },
        { value: "review", label: "Révision", count: due || undefined },
        { value: "grammar", label: "Grammaire", count: data.grammar.length },
        { value: "listening", label: "Listening" },
        { value: "speaking", label: "Speaking" },
        { value: "writing", label: "Writing" },
        { value: "progress", label: "Progression" },
      ]} />
      <div className="mt-5">
        {tab === "words" && <Vocabulary data={data} />}
        {tab === "review" && <Review data={data} />}
        {tab === "grammar" && <Grammar data={data} />}
        {tab === "listening" && <ListeningTab data={data} />}
        {tab === "speaking" && <SpeakingTab data={data} />}
        {tab === "writing" && <WritingTab data={data} />}
        {tab === "progress" && <Progress data={data} />}
      </div>
    </div>
  );
}

function speak(text: string) {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "en-GB";
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
}

function Vocabulary({ data }: { data: AppData }) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<WordStatus | "all">("all");
  const [cat, setCat] = useState("all");
  const [edit, setEdit] = useState<Word | null>(null);
  const [adding, setAdding] = useState(false);
  const cats = [...new Set(data.words.map((w) => w.category).filter(Boolean))].sort();
  const words = data.words
    .filter((w) => (status === "all" || w.status === status) && (cat === "all" || w.category === cat))
    .filter((w) => !q || `${w.word} ${w.translation}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  return (
    <>
      <div className="mb-3 flex gap-2">
        <label className="relative flex-1"><Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" /><input className="field pl-10" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un mot" /></label>
        <Button size="icon" variant="primary" aria-label="Ajouter un mot" className="h-[3.1rem] w-[3.1rem]" onClick={() => setAdding(true)}><Plus size={20} /></Button>
      </div>
      <div className="-mx-5 mb-2 flex gap-2 overflow-x-auto px-5 no-scrollbar">
        <Chip active={status === "all"} onClick={() => setStatus("all")} color="#C7B7D8">Tous</Chip>
        {(Object.keys(WORD_STATUS) as WordStatus[]).map((s) => <Chip key={s} active={status === s} onClick={() => setStatus(s)} color={WORD_STATUS[s].color}>{WORD_STATUS[s].label} · {data.words.filter((w) => w.status === s).length}</Chip>)}
      </div>
      {cats.length > 0 && (
        <div className="-mx-5 mb-4 flex gap-2 overflow-x-auto px-5 no-scrollbar">
          <Chip active={cat === "all"} onClick={() => setCat("all")} color="#F4EBDD">Toutes catégories</Chip>
          {cats.map((c) => <Chip key={c} active={cat === c} onClick={() => setCat(c)} color="#F4EBDD">{c}</Chip>)}
        </div>
      )}
      {data.words.length === 0 ? <EmptyState illustration="notebook" title="Ton carnet de mots" text="Ajoute chaque nouveau mot avec sa traduction, sa prononciation et un exemple." action={<Button onClick={() => setAdding(true)}><Plus size={16} /> Premier mot</Button>} /> : words.length === 0 ? <p className="py-8 text-center text-sm text-muted">Aucun mot ne correspond.</p> : (
        <ul className="grid gap-2.5 sm:grid-cols-2">
          {words.map((w) => (
            <li key={w.id}>
              <div className="paper flex items-start gap-3 p-4">
                <button onClick={() => setEdit(w)} className="min-w-0 flex-1 text-left">
                  <p className="flex items-baseline gap-2"><span className="font-display text-[1.45rem] font-medium leading-none text-ink" lang="en">{w.word}</span>{w.phonetic && <span className="text-[12px] text-muted">{w.phonetic}</span>}</p>
                  <p className="mt-1 text-[14px] font-medium text-cocoa">{w.translation}</p>
                  {w.example && <p className="mt-1.5 text-[13px] italic leading-snug text-muted" lang="en">“{w.example}”</p>}
                  <div className="mt-2 flex items-center gap-2">
                    <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold text-cocoa" style={{ background: WORD_STATUS[w.status].color }}>{WORD_STATUS[w.status].label}</span>
                    {w.category && <span className="text-[11px] text-muted">{w.category}</span>}
                    <ProgressBar value={w.mastery} color={LAV} height={4} className="ml-auto w-14" label="Maîtrise" />
                  </div>
                </button>
                <button onClick={() => speak(w.word)} aria-label={`Écouter ${w.word}`} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#EFE9F5] text-lavender-deep"><Volume2 size={16} /></button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <WordSheet open={adding} onClose={() => setAdding(false)} />
      <WordSheet open={!!edit} onClose={() => setEdit(null)} word={edit ?? undefined} />
    </>
  );
}

/** Session de révision espacée : carte recto/verso, 4 réponses. */
function Review({ data }: { data: AppData }) {
  const { toast } = useFeedback();
  const today = todayKey();
  const queue = useMemo(() => data.words.filter((w) => w.srs.due <= today).sort((a, b) => a.srs.box - b.srs.box || a.srs.due.localeCompare(b.srs.due)), [data.words, today]);
  const [flipped, setFlipped] = useState(false);
  const [done, setDone] = useState(0);
  const [reverse, setReverse] = useState(false);
  const w = queue[0];
  const grade = async (g: Grade) => {
    if (!w) return;
    await db.words.put(applyReview(w, g));
    setFlipped(false);
    setDone((d) => d + 1);
    if (queue.length === 1) toast("Révision terminée, bravo !");
  };
  if (!data.words.length) return <EmptyState illustration="notebook" title="Rien à réviser" text="Ajoute des mots : ils reviendront ici au bon moment, juste avant que tu ne les oublies." />;
  if (!w) {
    const next = [...data.words].sort((a, b) => a.srs.due.localeCompare(b.srs.due))[0];
    return <EmptyState illustration="moon" title={done ? `${done} mot${done > 1 ? "s" : ""} révisé${done > 1 ? "s" : ""}` : "Tout est à jour"} text={next ? `Prochaine révision le ${shortDate(next.srs.due)}.` : undefined} />;
  }
  return (
    <div className="mx-auto max-w-md">
      <div className="mb-3 flex items-center justify-between text-[13px] text-muted">
        <span>{queue.length} restant{queue.length > 1 ? "s" : ""}{done ? ` · ${done} fait${done > 1 ? "s" : ""}` : ""}</span>
        <button onClick={() => setReverse(!reverse)} className="font-semibold text-lavender-deep">{reverse ? "FR → EN" : "EN → FR"}</button>
      </div>
      <AnimatePresence mode="wait">
        <motion.button key={w.id + String(flipped)} initial={{ rotateY: 90, opacity: 0 }} animate={{ rotateY: 0, opacity: 1 }} exit={{ rotateY: -90, opacity: 0 }} transition={{ duration: 0.25 }}
          onClick={() => setFlipped(true)} className="flex min-h-[260px] w-full flex-col items-center justify-center rounded-[2rem] p-8 text-center shadow-[var(--shadow-lift)]"
          style={{ background: flipped ? "linear-gradient(160deg,#EFE9F5,#FFFDFA)" : "linear-gradient(160deg,#C7B7D8,#EFE9F5)" }}>
          {!flipped ? (
            <>
              <p className="font-display text-5xl font-medium text-ink" lang={reverse ? "fr" : "en"}>{reverse ? w.translation : w.word}</p>
              {!reverse && w.phonetic && <p className="mt-2 text-sm text-cocoa">{w.phonetic}</p>}
              <p className="mt-8 text-[12px] font-semibold uppercase tracking-widest text-cocoa/70">Touche pour révéler</p>
            </>
          ) : (
            <>
              <p className="font-display text-4xl font-medium text-ink">{reverse ? w.word : w.translation}</p>
              {w.example && <p className="mt-4 font-display text-lg italic text-cocoa" lang="en">“{w.example}”</p>}
              {w.exampleTranslation && <p className="mt-1 text-sm text-muted">{w.exampleTranslation}</p>}
            </>
          )}
        </motion.button>
      </AnimatePresence>
      {flipped ? (
        <div className="mt-4 grid grid-cols-4 gap-2">
          {([["again", "Oublié", "#F3D9DF", 0], ["hard", "Difficile", "#F4EBDD", 1], ["good", "Bien", "#E6DDF0", 2], ["easy", "Facile", "#DCE5D7", 3]] as [Grade, string, string, number][]).map(([g, l, c]) => {
            const box = g === "again" ? 0 : g === "hard" ? Math.max(1, w.srs.box) : g === "good" ? Math.min(6, w.srs.box + 1) : Math.min(6, w.srs.box + 2);
            const days = g === "again" ? 0 : g === "hard" ? Math.max(1, Math.round(BOX_INTERVALS[box] / 2)) : BOX_INTERVALS[box];
            return (
              <button key={g} onClick={() => grade(g)} className="tap flex flex-col items-center rounded-2xl py-3" style={{ background: c }}>
                <span className="text-[13px] font-semibold text-ink">{l}</span>
                <span className="text-[11px] text-muted">{days === 0 ? "aujourd’hui" : `${days} j`}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="mt-4 flex gap-2">
          <Button variant="outline" className="flex-1" onClick={() => speak(w.word)}><Volume2 size={16} /> Écouter</Button>
          <Button className="flex-1" onClick={() => setFlipped(true)}>Révéler</Button>
        </div>
      )}
    </div>
  );
}

function Grammar({ data }: { data: AppData }) {
  const [edit, setEdit] = useState<{ lesson?: GrammarLesson } | null>(null);
  const lessons = [...data.grammar].sort((a, b) => b.date.localeCompare(a.date));
  return (
    <>
      <Button variant="soft" className="mb-4 w-full" onClick={() => setEdit({})}><Plus size={16} /> Nouvelle leçon</Button>
      {lessons.length === 0 ? <EmptyState compact illustration="notebook" title="Aucune leçon" text="Note chaque règle apprise avec ses exemples et tes exercices." /> : (
        <ul className="space-y-2.5">
          {lessons.map((l) => (
            <li key={l.id}><button onClick={() => setEdit({ lesson: l })} className="paper w-full p-4 text-left">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-display text-xl font-medium text-ink">{l.title}</p>
                  {l.rule && <p className="mt-1 line-clamp-2 text-[13.5px] text-cocoa">{l.rule}</p>}
                  <p className="mt-1.5 text-[12px] text-muted">{shortDate(l.date)}{l.result ? ` · résultat ${l.result}` : ""}</p>
                </div>
                <div className="flex gap-0.5 pt-1">{[1, 2, 3, 4, 5].map((n) => <span key={n} className={cn("h-2 w-2 rounded-full", n <= l.mastery ? "bg-lavender-deep" : "bg-line")} />)}</div>
              </div>
            </button></li>
          ))}
        </ul>
      )}
      <GrammarSheet open={!!edit} onClose={() => setEdit(null)} lesson={edit?.lesson} />
    </>
  );
}

function LogList<T extends { id: string; date: string }>({ items, render, onAdd, onEdit, empty, icon }: { items: T[]; render: (t: T) => React.ReactNode; onAdd: () => void; onEdit: (t: T) => void; empty: string; icon: React.ReactNode }) {
  const sorted = [...items].sort((a, b) => b.date.localeCompare(a.date));
  return (
    <>
      <Button variant="soft" className="mb-4 w-full" onClick={onAdd}>{icon} Ajouter</Button>
      {sorted.length === 0 ? <EmptyState compact illustration="cup" title="Rien pour l’instant" text={empty} /> : (
        <ul className="space-y-2.5">{sorted.map((t) => <li key={t.id}><button onClick={() => onEdit(t)} className="paper w-full p-4 text-left">{render(t)}</button></li>)}</ul>
      )}
    </>
  );
}

function ListeningTab({ data }: { data: AppData }) {
  const [edit, setEdit] = useState<{ log?: ListeningLog } | null>(null);
  const total = data.listening.reduce((a, l) => a + l.minutes, 0);
  return (
    <>
      <p className="mb-3 text-sm text-muted">Total d’écoute : <strong className="text-ink">{fmtDuration(total * 60)}</strong></p>
      <LogList items={data.listening} onAdd={() => setEdit({})} onEdit={(log) => setEdit({ log })} icon={<Headphones size={16} />} empty="Podcasts, vidéos, films, séries : note ce que tu écoutes."
        render={(l) => (
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1"><p className="truncate text-[15px] font-semibold text-ink">{l.title}</p><p className="text-[12px] text-muted">{MEDIA_TYPES[l.mediaType]} · {shortDate(l.date)} · compréhension {l.comprehension}/5</p></div>
            <span className="font-display text-xl text-ink">{fmtDuration(l.minutes * 60, { compact: true })}</span>
          </div>
        )} />
      <ListeningSheet open={!!edit} onClose={() => setEdit(null)} log={edit?.log} />
    </>
  );
}

function SpeakingTab({ data }: { data: AppData }) {
  const [edit, setEdit] = useState<{ log?: SpeakingLog } | null>(null);
  return (
    <>
      <LogList items={data.speaking} onAdd={() => setEdit({})} onEdit={(log) => setEdit({ log })} icon={<Mic size={16} />} empty="Note tes pratiques orales, et enregistre ta voix si tu veux mesurer tes progrès."
        render={(l) => (
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1"><p className="truncate text-[15px] font-semibold text-ink">{l.topic}</p><p className="text-[12px] text-muted">{shortDate(l.date)}{l.audioId ? " · 🎙 audio" : ""}</p></div>
            <span className="font-display text-xl text-ink">{fmtDuration(l.minutes * 60, { compact: true })}</span>
          </div>
        )} />
      <SpeakingSheet open={!!edit} onClose={() => setEdit(null)} log={edit?.log} />
    </>
  );
}

function WritingTab({ data }: { data: AppData }) {
  const [edit, setEdit] = useState<{ log?: WritingLog } | null>(null);
  return (
    <>
      <LogList items={data.writing} onAdd={() => setEdit({})} onEdit={(log) => setEdit({ log })} icon={<PenLine size={16} />} empty="Rédige en anglais, puis note tes corrections et tes erreurs fréquentes."
        render={(l) => (
          <div>
            <div className="flex items-baseline gap-3"><p className="min-w-0 flex-1 truncate text-[15px] font-semibold text-ink">{l.topic || "Texte libre"}</p><span className="text-[12px] text-muted">{shortDate(l.date)} · {l.wordCount} mots</span></div>
            <p className="mt-1 line-clamp-2 font-display text-[1.05rem] italic text-cocoa" lang="en">{l.text}</p>
          </div>
        )} />
      <WritingSheet open={!!edit} onClose={() => setEdit(null)} log={edit?.log} />
    </>
  );
}

function Progress({ data }: { data: AppData }) {
  const [edit, setEdit] = useState<{ a?: Assessment } | null>(null);
  const year = data.profile.year;
  const s = englishStats(data, rangeFor("year", `${year}-01-01`));
  const all = englishStats(data, { from: "1900-01-01", to: "2999-12-31" });
  const assessments = [...data.assessments].sort((a, b) => b.date.localeCompare(a.date));
  const latest = assessments[0];
  const level = (l: string) => CEFR.indexOf(l as (typeof CEFR)[number]) + 1;
  const monthly = MONTHS.map((m, i) => {
    const k = `${year}-${String(i + 1).padStart(2, "0")}`;
    return { label: m.slice(0, 1), value: data.words.filter((w) => w.date.startsWith(k)).length };
  });
  const monthlyTime = MONTHS.map((m, i) => {
    const k = `${year}-${String(i + 1).padStart(2, "0")}`;
    return { label: m.slice(0, 1), value: Math.round(data.sessions.filter((x) => x.activityId === ACTIVITY_IDS.english && x.date.startsWith(k)).reduce((a, x) => a + x.seconds, 0) / 60) };
  });
  const skillActivity = [
    { skill: "Vocabulaire", text: `${all.totalWords} mots, ${all.mastered} maîtrisés` },
    { skill: "Grammaire", text: `${all.lessons} leçon${all.lessons > 1 ? "s" : ""}` },
    { skill: "Listening", text: fmtDuration(all.listeningMin * 60) },
    { skill: "Speaking", text: fmtDuration(all.speakingMin * 60) },
    { skill: "Writing", text: `${all.texts} texte${all.texts > 1 ? "s" : ""}, ${all.writtenWords} mots` },
  ];
  return (
    <div className="space-y-4">
      <Card eyebrow="Auto-évaluation CECRL" title={latest ? `Niveau estimé : ${latest.overall}` : "Mon niveau"} action={<Button size="sm" variant="soft" onClick={() => setEdit({})}><Plus size={14} /> Bilan</Button>}>
        {latest ? (
          <>
            <SkillsRadar data={SKILLS.map((k) => ({ skill: SKILL_LABEL[k], value: level(latest.levels[k]), level: latest.levels[k] }))} color={LAV} />
            <div className="mt-2 grid grid-cols-3 gap-2">
              {SKILLS.map((k) => <div key={k} className="rounded-2xl bg-[#F3EFF8] p-2.5 text-center"><p className="font-display text-2xl text-ink">{latest.levels[k]}</p><p className="text-[11px] font-semibold text-cocoa">{SKILL_LABEL[k]}</p></div>)}
            </div>
            <p className="mt-3 text-xs text-muted">Ton niveau ne change jamais automatiquement : il évolue uniquement avec tes bilans de compétences.</p>
          </>
        ) : <EmptyState compact illustration="flowers" title="Fais ton premier bilan" text="Évalue chaque compétence de A1 à C2. Refais un bilan chaque mois ou chaque trimestre pour suivre ton évolution." action={<Button onClick={() => setEdit({})}>Commencer</Button>} />}
      </Card>
      {assessments.length > 1 && (
        <Card eyebrow="Historique" title="Mes bilans">
          <ul className="divide-y divide-line/70">
            {assessments.map((a) => <li key={a.id}><button onClick={() => setEdit({ a })} className="flex w-full items-center gap-3 py-2.5 text-left"><span className="flex-1 text-sm text-cocoa">{shortDate(a.date)} {a.date.slice(0, 4)}</span><span className="text-[12px] text-muted">{SKILLS.map((k) => a.levels[k]).join(" · ")}</span><span className="grid h-9 w-9 place-items-center rounded-full bg-lavender font-semibold text-ink">{a.overall}</span></button></li>)}
          </ul>
        </Card>
      )}
      <Card eyebrow="Ce que j’ai pratiqué" title="Par compétence">
        <ul className="space-y-2">{skillActivity.map((x) => <li key={x.skill} className="flex justify-between rounded-2xl bg-cream px-4 py-2.5 text-[14px]"><span className="font-semibold text-cocoa">{x.skill}</span><span className="text-ink">{x.text}</span></li>)}</ul>
      </Card>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Metric label="Mots enregistrés" value={all.totalWords} tint="#F3EFF8" />
        <Metric label="Mots maîtrisés" value={all.mastered} tint="#F3EFF8" />
        <Metric label="Leçons réalisées" value={all.lessons} tint="#F3EFF8" />
        <Metric label="Textes rédigés" value={all.texts} tint="#F3EFF8" />
        <Metric label="Heures d’écoute" value={fmtHours(all.listeningMin * 60)} tint="#FAF7F2" />
        <Metric label="Heures d’oral" value={fmtHours(all.speakingMin * 60)} tint="#FAF7F2" />
        <Metric label={`Temps total ${year}`} value={fmtHours(s.seconds)} tint="#FAF7F2" />
        <Metric label={`Mots appris en ${year}`} value={s.words} tint="#FAF7F2" />
      </div>
      <Card eyebrow="Progression mensuelle" title="Nouveaux mots par mois"><SimpleBars data={monthly} color={LAV} name="Mots" /></Card>
      <Card eyebrow="Progression mensuelle" title="Minutes d’anglais par mois"><SimpleBars data={monthlyTime} color={LAV} name="Temps" format={(v) => (v >= 60 ? `${Math.round(v / 60)}h` : `${v}m`)} /></Card>
      <AssessmentSheet open={!!edit} onClose={() => setEdit(null)} assessment={edit?.a} last={latest} />
    </div>
  );
}
