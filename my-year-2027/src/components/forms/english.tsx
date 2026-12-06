"use client";
import { Mic, Square, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { db, stamp, touch } from "@/lib/db";
import { todayKey } from "@/lib/dates";
import { deleteLog, saveLog } from "@/lib/logs";
import { deleteMedia, saveMedia, useMediaUrl } from "@/lib/media";
import { ACTIVITY_IDS } from "@/lib/seed";
import { newSrs, srsForStatus, masteryFromBox } from "@/lib/srs";
import type { Assessment, Cefr, GrammarLesson, ListeningLog, MediaType, Skill, SpeakingLog, Word, WordStatus, WritingLog } from "@/lib/types";
import { SKILLS } from "@/lib/types";
import { Sheet } from "../ui/sheet";
import { Button } from "../ui/button";
import { Field, Input, NumberInput, Select, Textarea } from "../ui/fields";
import { useFeedback } from "../ui/feedback";
import { FormFooter, Grid, Stack, num, useDraft } from "./common";

export const WORD_STATUS: Record<WordStatus, { label: string; color: string }> = {
  new: { label: "Nouveau", color: "#EFE9F5" },
  review: { label: "À revoir", color: "#F3D9DF" },
  learning: { label: "En apprentissage", color: "#E6DDF0" },
  mastered: { label: "Maîtrisé", color: "#DCE5D7" },
};
export const WORD_CATEGORIES = ["Quotidien", "Travail", "Informatique", "Voyage", "Émotions", "Expressions", "Verbes irréguliers", "Phrasal verbs", "Cuisine", "Lecture"];
export const MEDIA_TYPES: Record<MediaType, string> = { podcast: "Podcast", video: "Vidéo", film: "Film", series: "Série", other: "Autre" };
export const CEFR: Cefr[] = ["A1", "A2", "B1", "B2", "C1", "C2"];
export const SKILL_LABEL: Record<Skill, string> = { vocabulary: "Vocabulaire", grammar: "Grammaire", listening: "Listening", reading: "Reading", speaking: "Speaking", writing: "Writing" };
const EN = ACTIVITY_IDS.english;

export function WordSheet({ open, onClose, word }: { open: boolean; onClose: () => void; word?: Word }) {
  const { toast } = useFeedback();
  const { draft, set, setDraft, errors, setErrors } = useDraft(() => ({
    word: word?.word ?? "", translation: word?.translation ?? "", phonetic: word?.phonetic ?? "", example: word?.example ?? "",
    exampleTranslation: word?.exampleTranslation ?? "", date: word?.date ?? todayKey(), category: word?.category ?? "", status: word?.status ?? ("new" as WordStatus),
  }), open);
  const save = async (again = false) => {
    const e: Record<string, string> = {};
    if (!draft.word.trim()) e.word = "Le mot est obligatoire.";
    if (!draft.translation.trim()) e.translation = "Ajoute une traduction.";
    setErrors(e);
    if (Object.keys(e).length) return;
    const clean = { ...draft, word: draft.word.trim(), translation: draft.translation.trim() };
    if (word) {
      const srs = clean.status !== word.status ? srsForStatus(clean.status, word.srs) : word.srs;
      await db.words.put(touch({ ...word, ...clean, srs, mastery: masteryFromBox(srs.box) }));
      toast("Mot modifié");
      onClose();
    } else {
      const dup = await db.words.filter((w) => w.word.toLowerCase() === clean.word.toLowerCase()).first();
      if (dup) return setErrors({ word: "Ce mot est déjà dans ton vocabulaire." });
      const srs = srsForStatus(clean.status, newSrs());
      await db.words.add(stamp({ ...clean, srs, mastery: masteryFromBox(srs.box) }) as Word);
      toast(`« ${clean.word} » ajouté`);
      if (again) setDraft((d) => ({ ...d, word: "", translation: "", phonetic: "", example: "", exampleTranslation: "" }));
      else onClose();
    }
  };
  return (
    <Sheet open={open} onClose={onClose} title={word ? "Modifier le mot" : "Nouveau mot"}
      footer={word
        ? <FormFooter onSave={() => save()} onDelete={async () => { await db.words.delete(word.id); toast("Mot supprimé"); onClose(); }} deleteLabel={`« ${word.word} »`} />
        : <div className="flex gap-3"><Button variant="outline" size="lg" className="flex-1" onClick={() => save(true)}>Enregistrer + suivant</Button><Button size="lg" className="flex-1" onClick={() => save()}>Enregistrer</Button></div>}>
      <Stack>
        <Grid>
          <Field label="Mot anglais" error={errors.word}><Input value={draft.word} onChange={(e) => set("word", e.target.value)} placeholder="cozy" autoCapitalize="none" lang="en" invalid={!!errors.word} /></Field>
          <Field label="Traduction" error={errors.translation}><Input value={draft.translation} onChange={(e) => set("translation", e.target.value)} placeholder="douillet" invalid={!!errors.translation} /></Field>
        </Grid>
        <Field label="Prononciation phonétique"><Input value={draft.phonetic} onChange={(e) => set("phonetic", e.target.value)} placeholder="/ˈkəʊ.zi/" /></Field>
        <Field label="Exemple"><Input value={draft.example} onChange={(e) => set("example", e.target.value)} lang="en" placeholder="The café was warm and cozy." /></Field>
        <Field label="Traduction de l’exemple"><Input value={draft.exampleTranslation} onChange={(e) => set("exampleTranslation", e.target.value)} /></Field>
        <Grid>
          <Field label="Catégorie"><Input value={draft.category} onChange={(e) => set("category", e.target.value)} list="word-cats" /></Field>
          <Field label="Appris le"><Input type="date" value={draft.date} onChange={(e) => set("date", e.target.value)} /></Field>
        </Grid>
        <datalist id="word-cats">{WORD_CATEGORIES.map((c) => <option key={c} value={c} />)}</datalist>
        <Field label="Statut">
          <div className="grid grid-cols-2 gap-2">
            {(Object.keys(WORD_STATUS) as WordStatus[]).map((s) => (
              <button key={s} type="button" onClick={() => set("status", s)} className={`tap h-10 rounded-2xl text-[13px] font-semibold ${draft.status === s ? "text-ink ring-2 ring-lavender-deep/30" : "text-muted"}`} style={{ background: draft.status === s ? WORD_STATUS[s].color : "#FAF7F2" }}>{WORD_STATUS[s].label}</button>
            ))}
          </div>
        </Field>
      </Stack>
    </Sheet>
  );
}

export function GrammarSheet({ open, onClose, lesson }: { open: boolean; onClose: () => void; lesson?: GrammarLesson }) {
  const { toast } = useFeedback();
  const { draft, set, errors, setErrors } = useDraft(() => ({
    title: lesson?.title ?? "", rule: lesson?.rule ?? "", explanation: lesson?.explanation ?? "", examples: lesson?.examples ?? "",
    exercises: lesson?.exercises ?? "", result: lesson?.result ?? "", date: lesson?.date ?? todayKey(), mastery: lesson?.mastery ?? 2,
  }), open);
  const save = async () => {
    if (!draft.title.trim()) return setErrors({ title: "Nom de la leçon obligatoire." });
    if (lesson) await db.grammar.put(touch({ ...lesson, ...draft }));
    else await db.grammar.add(stamp(draft) as GrammarLesson);
    toast("Leçon enregistrée");
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title={lesson ? "Modifier la leçon" : "Leçon de grammaire"} size="lg"
      footer={<FormFooter onSave={save} onDelete={lesson ? async () => { await db.grammar.delete(lesson.id); toast("Leçon supprimée"); onClose(); } : undefined} />}>
      <Stack>
        <Field label="Nom de la leçon" error={errors.title}><Input value={draft.title} onChange={(e) => set("title", e.target.value)} placeholder="Present perfect vs past simple" /></Field>
        <Field label="Règle"><Textarea value={draft.rule} onChange={(e) => set("rule", e.target.value)} /></Field>
        <Field label="Explications"><Textarea value={draft.explanation} onChange={(e) => set("explanation", e.target.value)} /></Field>
        <Field label="Exemples"><Textarea value={draft.examples} onChange={(e) => set("examples", e.target.value)} lang="en" /></Field>
        <Field label="Exercices"><Textarea value={draft.exercises} onChange={(e) => set("exercises", e.target.value)} /></Field>
        <Grid>
          <Field label="Résultat"><Input value={draft.result} onChange={(e) => set("result", e.target.value)} placeholder="8/10" /></Field>
          <Field label="Date"><Input type="date" value={draft.date} onChange={(e) => set("date", e.target.value)} /></Field>
        </Grid>
        <MasteryField value={draft.mastery} onChange={(v) => set("mastery", v)} />
      </Stack>
    </Sheet>
  );
}

function MasteryField({ value, onChange, label = "Niveau de maîtrise" }: { value: number; onChange: (v: number) => void; label?: string }) {
  const labels = ["", "Découverte", "Fragile", "Correct", "Solide", "Acquis"];
  return (
    <Field label={label}>
      <div className="flex gap-1.5">{[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" onClick={() => onChange(n)} className={`tap h-10 flex-1 rounded-xl text-xs font-semibold ${n <= value ? "bg-lavender text-ink" : "bg-cream text-muted"}`}>{n}</button>
      ))}</div>
      <span className="mt-1 block text-xs text-muted">{labels[value]}</span>
    </Field>
  );
}

export function ListeningSheet({ open, onClose, log, sessionId, minutes }: { open: boolean; onClose: () => void; log?: ListeningLog; sessionId?: string; minutes?: number }) {
  const { toast } = useFeedback();
  const { draft, set, errors, setErrors } = useDraft(() => ({
    date: log?.date ?? todayKey(), mediaType: log?.mediaType ?? ("podcast" as MediaType), title: log?.title ?? "",
    minutes: (log?.minutes ?? minutes ?? "") as number | "", comprehension: log?.comprehension ?? 3, newWords: log?.newWords ?? "", comment: log?.comment ?? "",
  }), open);
  const save = async () => {
    const e: Record<string, string> = {};
    if (!draft.title.trim()) e.title = "Indique ce que tu as écouté.";
    if (!num(draft.minutes)) e.minutes = "Indique la durée d’écoute.";
    setErrors(e);
    if (Object.keys(e).length) return;
    await saveLog<ListeningLog>("listening", { ...draft, id: log?.id, minutes: num(draft.minutes), sessionId: log?.sessionId ?? sessionId }, { activityId: EN, label: `Listening · ${draft.title}`, refType: "english" });
    toast("Écoute enregistrée");
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title="Compréhension orale"
      footer={<FormFooter onSave={save} onDelete={log ? async () => { await deleteLog("listening", log.id); toast("Supprimé"); onClose(); } : undefined} />}>
      <Stack>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(MEDIA_TYPES) as MediaType[]).map((m) => (
            <button key={m} type="button" onClick={() => set("mediaType", m)} className={`tap h-9 rounded-full px-3.5 text-[13px] font-semibold ${draft.mediaType === m ? "bg-lavender text-ink" : "bg-cream text-muted"}`}>{MEDIA_TYPES[m]}</button>
          ))}
        </div>
        <Field label="Titre" error={errors.title}><Input value={draft.title} onChange={(e) => set("title", e.target.value)} placeholder="6 Minute English, Friends S01E03…" /></Field>
        <Grid>
          <Field label="Date"><Input type="date" value={draft.date} onChange={(e) => set("date", e.target.value)} /></Field>
          <Field label="Durée (min)" error={errors.minutes}><NumberInput value={draft.minutes} onChange={(v) => set("minutes", v)} /></Field>
        </Grid>
        <Field label={`Compréhension : ${draft.comprehension}/5`}>
          <input type="range" min={1} max={5} value={draft.comprehension} onChange={(e) => set("comprehension", Number(e.target.value))} className="w-full" />
        </Field>
        <Field label="Nouveaux mots découverts"><Textarea value={draft.newWords} onChange={(e) => set("newWords", e.target.value)} lang="en" /></Field>
        <Field label="Commentaire"><Textarea value={draft.comment} onChange={(e) => set("comment", e.target.value)} /></Field>
      </Stack>
    </Sheet>
  );
}

function AudioRecorder({ value, onChange }: { value?: string; onChange: (id?: string) => void }) {
  const url = useMediaUrl(value);
  const [rec, setRec] = useState<MediaRecorder | null>(null);
  const [secs, setSecs] = useState(0);
  const [err, setErr] = useState("");
  const chunks = useRef<Blob[]>([]);
  useEffect(() => {
    if (!rec) return;
    const t = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [rec]);
  const start = async () => {
    setErr("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(stream);
      chunks.current = [];
      r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      r.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks.current, { type: r.mimeType || "audio/mp4" });
        onChange(await saveMedia(blob));
      };
      r.start();
      setSecs(0);
      setRec(r);
    } catch {
      setErr("Micro indisponible : autorise l’accès au micro dans les réglages.");
    }
  };
  const stop = () => { rec?.stop(); setRec(null); };
  return (
    <div className="rounded-2xl bg-cream p-3">
      {url ? (
        <div className="flex items-center gap-2">
          <audio src={url} controls className="h-10 min-w-0 flex-1" />
          <button type="button" onClick={() => { deleteMedia([value]); onChange(undefined); }} className="grid h-10 w-10 place-items-center rounded-full text-muted hover:bg-beige" aria-label="Supprimer l’enregistrement"><Trash2 size={16} /></button>
        </div>
      ) : rec ? (
        <Button variant="danger" className="w-full" onClick={stop}><Square size={14} fill="currentColor" /> Arrêter · {secs}s</Button>
      ) : (
        <Button variant="soft" className="w-full" onClick={start}><Mic size={16} /> Enregistrer ma voix</Button>
      )}
      {err && <p className="mt-2 text-xs text-[#A34C4C]">{err}</p>}
    </div>
  );
}

export function SpeakingSheet({ open, onClose, log, sessionId, minutes }: { open: boolean; onClose: () => void; log?: SpeakingLog; sessionId?: string; minutes?: number }) {
  const { toast } = useFeedback();
  const { draft, set, errors, setErrors } = useDraft(() => ({
    date: log?.date ?? todayKey(), topic: log?.topic ?? "", minutes: (log?.minutes ?? minutes ?? "") as number | "", difficulties: log?.difficulties ?? "",
    newWords: log?.newWords ?? "", notes: log?.notes ?? "", audioId: log?.audioId,
  }), open);
  const save = async () => {
    const e: Record<string, string> = {};
    if (!draft.topic.trim()) e.topic = "Indique le sujet travaillé.";
    if (!num(draft.minutes)) e.minutes = "Indique la durée.";
    setErrors(e);
    if (Object.keys(e).length) return;
    await saveLog<SpeakingLog>("speaking", { ...draft, id: log?.id, minutes: num(draft.minutes), sessionId: log?.sessionId ?? sessionId }, { activityId: EN, label: `Speaking · ${draft.topic}`, refType: "english" });
    toast("Pratique orale enregistrée");
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title="Expression orale"
      footer={<FormFooter onSave={save} onDelete={log ? async () => { await deleteLog("speaking", log.id); await deleteMedia([log.audioId]); toast("Supprimé"); onClose(); } : undefined} />}>
      <Stack>
        <Field label="Sujet travaillé" error={errors.topic}><Input value={draft.topic} onChange={(e) => set("topic", e.target.value)} placeholder="Me présenter en entretien" /></Field>
        <Grid>
          <Field label="Date"><Input type="date" value={draft.date} onChange={(e) => set("date", e.target.value)} /></Field>
          <Field label="Durée (min)" error={errors.minutes}><NumberInput value={draft.minutes} onChange={(v) => set("minutes", v)} /></Field>
        </Grid>
        <Field label="Enregistrement audio (facultatif)"><AudioRecorder value={draft.audioId} onChange={(v) => set("audioId", v)} /></Field>
        <Field label="Difficultés"><Textarea value={draft.difficulties} onChange={(e) => set("difficulties", e.target.value)} /></Field>
        <Field label="Nouveaux mots utilisés"><Textarea value={draft.newWords} onChange={(e) => set("newWords", e.target.value)} lang="en" /></Field>
        <Field label="Notes"><Textarea value={draft.notes} onChange={(e) => set("notes", e.target.value)} /></Field>
      </Stack>
    </Sheet>
  );
}

export const countWords = (t: string) => (t.trim() ? t.trim().split(/\s+/).length : 0);

export function WritingSheet({ open, onClose, log, sessionId, minutes }: { open: boolean; onClose: () => void; log?: WritingLog; sessionId?: string; minutes?: number }) {
  const { toast } = useFeedback();
  const { draft, set, errors, setErrors } = useDraft(() => ({
    date: log?.date ?? todayKey(), topic: log?.topic ?? "", text: log?.text ?? "", corrections: log?.corrections ?? "",
    frequentErrors: log?.frequentErrors ?? "", minutes: (log?.minutes ?? minutes ?? "") as number | "",
  }), open);
  const words = countWords(draft.text);
  const save = async () => {
    const e: Record<string, string> = {};
    if (!draft.text.trim()) e.text = "Écris ton texte.";
    setErrors(e);
    if (Object.keys(e).length) return;
    await saveLog<WritingLog>("writing", { ...draft, id: log?.id, wordCount: words, minutes: num(draft.minutes), sessionId: log?.sessionId ?? sessionId }, { activityId: EN, label: `Writing · ${draft.topic || "texte"}`, refType: "english" });
    toast(`Texte enregistré · ${words} mots`);
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title="Expression écrite" size="lg"
      footer={<FormFooter onSave={save} onDelete={log ? async () => { await deleteLog("writing", log.id); toast("Supprimé"); onClose(); } : undefined} />}>
      <Stack>
        <Grid>
          <Field label="Sujet"><Input value={draft.topic} onChange={(e) => set("topic", e.target.value)} placeholder="My dream holiday" /></Field>
          <Field label="Date"><Input type="date" value={draft.date} onChange={(e) => set("date", e.target.value)} /></Field>
        </Grid>
        <Field label={`Texte rédigé · ${words} mot${words > 1 ? "s" : ""}`} error={errors.text}><Textarea value={draft.text} onChange={(e) => set("text", e.target.value)} lang="en" className="min-h-[180px] font-display text-lg" /></Field>
        <Field label="Corrections"><Textarea value={draft.corrections} onChange={(e) => set("corrections", e.target.value)} /></Field>
        <Field label="Erreurs fréquentes"><Textarea value={draft.frequentErrors} onChange={(e) => set("frequentErrors", e.target.value)} placeholder="Oubli du -s à la 3e personne…" /></Field>
        <Field label="Temps d’écriture (min)" hint="Facultatif, ajouté à ton suivi du temps."><NumberInput value={draft.minutes} onChange={(v) => set("minutes", v)} /></Field>
      </Stack>
    </Sheet>
  );
}

export function AssessmentSheet({ open, onClose, assessment, last }: { open: boolean; onClose: () => void; assessment?: Assessment; last?: Assessment }) {
  const { toast } = useFeedback();
  const base = assessment ?? last;
  const { draft, set } = useDraft(() => ({
    date: assessment?.date ?? todayKey(),
    levels: { ...(base?.levels ?? (Object.fromEntries(SKILLS.map((s) => [s, "A2"])) as Record<Skill, Cefr>)) },
    overall: base?.overall ?? ("A2" as Cefr),
    notes: assessment?.notes ?? "",
  }), open);
  const save = async () => {
    if (assessment) await db.assessments.put(touch({ ...assessment, ...draft }));
    else await db.assessments.add(stamp(draft) as Assessment);
    toast("Bilan de compétences enregistré");
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title="Bilan de compétences" subtitle="Auto-évaluation CECRL, compétence par compétence."
      footer={<FormFooter onSave={save} onDelete={assessment ? async () => { await db.assessments.delete(assessment.id); onClose(); } : undefined} />}>
      <Stack>
        <Field label="Date"><Input type="date" value={draft.date} onChange={(e) => set("date", e.target.value)} /></Field>
        {SKILLS.map((s) => (
          <div key={s}>
            <p className="mb-1.5 text-[13px] font-semibold text-cocoa">{SKILL_LABEL[s]}</p>
            <div className="grid grid-cols-6 gap-1.5">
              {CEFR.map((l) => (
                <button key={l} type="button" onClick={() => set("levels", { ...draft.levels, [s]: l })} className={`tap h-10 rounded-xl text-[13px] font-semibold ${draft.levels[s] === l ? "bg-lavender text-ink" : "bg-cream text-muted"}`}>{l}</button>
              ))}
            </div>
          </div>
        ))}
        <Field label="Niveau global estimé">
          <Select value={draft.overall} onChange={(e) => set("overall", e.target.value as Cefr)}>{CEFR.map((l) => <option key={l}>{l}</option>)}</Select>
        </Field>
        <Field label="Commentaire" hint="Sur quoi t’appuies-tu ? (test en ligne, exercice, ressenti…)"><Textarea value={draft.notes} onChange={(e) => set("notes", e.target.value)} /></Field>
      </Stack>
    </Sheet>
  );
}
