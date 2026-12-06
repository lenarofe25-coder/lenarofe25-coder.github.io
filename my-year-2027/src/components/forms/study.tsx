"use client";
import { useLiveQuery } from "dexie-react-hooks";
import { db, stamp, touch } from "@/lib/db";
import { addDaysKey, todayKey } from "@/lib/dates";
import { deleteLog, saveLog } from "@/lib/logs";
import { ACTIVITY_IDS } from "@/lib/seed";
import { PALETTE } from "@/lib/colors";
import type { Chapter, ChapterStatus, StudyItem, StudyItemKind, StudyLog, Subject } from "@/lib/types";
import { Sheet } from "../ui/sheet";
import { ColorPicker, Field, Input, NumberInput, Segmented, Select, Textarea } from "../ui/fields";
import { useFeedback } from "../ui/feedback";
import { FormFooter, Grid, Stack, num, useDraft } from "./common";

export const CHAPTER_STATUS: Record<ChapterStatus, { label: string; color: string }> = {
  tolearn: { label: "À apprendre", color: "#EADFD3" },
  inprogress: { label: "En cours", color: "#C7B7D8" },
  toreview: { label: "À revoir", color: "#DCAEBB" },
  mastered: { label: "Maîtrisé", color: "#A9B9A1" },
};

export function SubjectSheet({ open, onClose, subject }: { open: boolean; onClose: () => void; subject?: Subject }) {
  const { toast } = useFeedback();
  const { draft, set, errors, setErrors } = useDraft(() => ({ name: subject?.name ?? "", color: subject?.color ?? PALETTE[0] }), open);
  const save = async () => {
    if (!draft.name.trim()) return setErrors({ name: "Nom obligatoire." });
    if (subject) await db.subjects.put(touch({ ...subject, ...draft, name: draft.name.trim() }));
    else await db.subjects.add(stamp({ name: draft.name.trim(), color: draft.color, order: await db.subjects.count() }) as Subject);
    toast(subject ? "Matière modifiée" : "Matière ajoutée");
    onClose();
  };
  const remove = subject ? async () => {
    await db.transaction("rw", [db.subjects, db.chapters, db.studyItems], async () => {
      await db.chapters.where("subjectId").equals(subject.id).delete();
      await db.studyItems.where("subjectId").equals(subject.id).delete();
      await db.subjects.delete(subject.id);
    });
    toast("Matière supprimée");
    onClose();
  } : undefined;
  return (
    <Sheet open={open} onClose={onClose} title={subject ? "Modifier la matière" : "Nouvelle matière"} size="sm" footer={<FormFooter onSave={save} onDelete={remove} deleteLabel="cette matière, ses chapitres, exercices et notes (le temps déjà enregistré est conservé)" />}>
      <Stack>
        <Field label="Nom" error={errors.name}><Input value={draft.name} onChange={(e) => set("name", e.target.value)} /></Field>
        <Field label="Couleur"><ColorPicker value={draft.color} onChange={(c) => set("color", c)} /></Field>
      </Stack>
    </Sheet>
  );
}

export function ChapterSheet({ open, onClose, chapter, subjectId }: { open: boolean; onClose: () => void; chapter?: Chapter; subjectId: string }) {
  const { toast } = useFeedback();
  const { draft, set, errors, setErrors } = useDraft(() => ({
    title: chapter?.title ?? "", status: chapter?.status ?? ("tolearn" as ChapterStatus), course: chapter?.course ?? "", sheet: chapter?.sheet ?? "",
    nextReview: chapter?.nextReview ?? "", reminderTime: chapter?.reminderTime ?? "",
  }), open);
  const save = async () => {
    if (!draft.title.trim()) return setErrors({ title: "Titre obligatoire." });
    const data = { ...draft, title: draft.title.trim(), nextReview: draft.nextReview || undefined, reminderTime: draft.reminderTime || undefined };
    if (chapter) await db.chapters.put(touch({ ...chapter, ...data }));
    else await db.chapters.add(stamp({ ...data, subjectId, order: await db.chapters.where("subjectId").equals(subjectId).count(), srsBox: 0 }) as Chapter);
    toast(chapter ? "Chapitre enregistré" : "Chapitre ajouté");
    onClose();
  };
  const remove = chapter ? async () => { await db.chapters.delete(chapter.id); toast("Chapitre supprimé"); onClose(); } : undefined;
  return (
    <Sheet open={open} onClose={onClose} title={chapter ? chapter.title : "Nouveau chapitre"} size="lg" footer={<FormFooter onSave={save} onDelete={remove} deleteLabel="ce chapitre" />}>
      <Stack>
        <Field label="Titre" error={errors.title}><Input value={draft.title} onChange={(e) => set("title", e.target.value)} /></Field>
        <Field label="Statut">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(Object.keys(CHAPTER_STATUS) as ChapterStatus[]).map((s) => (
              <button key={s} type="button" onClick={() => set("status", s)} className={`tap h-11 rounded-2xl text-[13px] font-semibold ${draft.status === s ? "text-ink ring-2 ring-cocoa/25" : "text-muted"}`} style={{ background: draft.status === s ? CHAPTER_STATUS[s].color : "#FAF7F2" }}>
                {CHAPTER_STATUS[s].label}
              </button>
            ))}
          </div>
        </Field>
        <Field label="Cours" hint="Tes notes de cours."><Textarea value={draft.course} onChange={(e) => set("course", e.target.value)} className="min-h-[140px]" /></Field>
        <Field label="Fiche de révision" hint="L’essentiel à retenir."><Textarea value={draft.sheet} onChange={(e) => set("sheet", e.target.value)} className="min-h-[140px]" /></Field>
        <Grid>
          <Field label="Prochaine révision"><Input type="date" value={draft.nextReview} onChange={(e) => set("nextReview", e.target.value)} /></Field>
          <Field label="Heure du rappel"><Input type="time" value={draft.reminderTime} onChange={(e) => set("reminderTime", e.target.value)} /></Field>
        </Grid>
      </Stack>
    </Sheet>
  );
}

export function StudyItemSheet({ open, onClose, item, subjectId, kind = "exercise" }: { open: boolean; onClose: () => void; item?: StudyItem; subjectId: string; kind?: StudyItemKind }) {
  const { toast } = useFeedback();
  const chapters = useLiveQuery(() => db.chapters.where("subjectId").equals(item?.subjectId ?? subjectId).sortBy("order"), [subjectId, item?.subjectId]) ?? [];
  const { draft, set, errors, setErrors } = useDraft(() => ({
    kind: item?.kind ?? kind, title: item?.title ?? "", date: item?.date ?? todayKey(), chapterId: item?.chapterId ?? "",
    score: (item?.score ?? "") as number | "", outOf: (item?.outOf ?? 20) as number | "", notes: item?.notes ?? "",
  }), open);
  const save = async () => {
    const e: Record<string, string> = {};
    if (!draft.title.trim()) e.title = "Titre obligatoire.";
    if (draft.score !== "" && num(draft.outOf) <= 0) e.outOf = "Barème invalide.";
    if (draft.score !== "" && draft.score > num(draft.outOf)) e.score = "La note dépasse le barème.";
    setErrors(e);
    if (Object.keys(e).length) return;
    const data = { ...draft, title: draft.title.trim(), chapterId: draft.chapterId || undefined, score: draft.score === "" ? undefined : draft.score, outOf: num(draft.outOf) || 20, subjectId: item?.subjectId ?? subjectId };
    if (item) await db.studyItems.put(touch({ ...item, ...data }));
    else await db.studyItems.add(stamp(data) as StudyItem);
    toast("Enregistré");
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title={item ? "Modifier" : draft.kind === "mock" ? "Examen blanc" : "Exercice"}
      footer={<FormFooter onSave={save} onDelete={item ? async () => { await db.studyItems.delete(item.id); toast("Supprimé"); onClose(); } : undefined} />}>
      <Stack>
        <Segmented value={draft.kind} onChange={(v) => set("kind", v)} options={[{ value: "exercise", label: "Exercice" }, { value: "mock", label: "Examen blanc" }]} />
        <Field label="Intitulé" error={errors.title}><Input value={draft.title} onChange={(e) => set("title", e.target.value)} placeholder={draft.kind === "mock" ? "BTS blanc n°1" : "Exercice VLAN"} /></Field>
        <Grid>
          <Field label="Date"><Input type="date" value={draft.date} onChange={(e) => set("date", e.target.value)} /></Field>
          <Field label="Chapitre"><Select value={draft.chapterId} onChange={(e) => set("chapterId", e.target.value)}><option value="">—</option>{chapters.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</Select></Field>
          <Field label="Note obtenue" error={errors.score} hint="Facultatif"><NumberInput value={draft.score} onChange={(v) => set("score", v)} step={0.25} /></Field>
          <Field label="Sur" error={errors.outOf}><NumberInput value={draft.outOf} onChange={(v) => set("outOf", v)} /></Field>
        </Grid>
        <Field label="Notes"><Textarea value={draft.notes} onChange={(e) => set("notes", e.target.value)} /></Field>
      </Stack>
    </Sheet>
  );
}

const REVIEW_PRESETS = [{ d: 1, l: "Demain" }, { d: 3, l: "Dans 3 jours" }, { d: 7, l: "Dans 1 semaine" }, { d: 14, l: "Dans 2 semaines" }];

export function StudyLogSheet({ open, onClose, log, subjectId, chapterId, sessionId, minutes }: { open: boolean; onClose: () => void; log?: StudyLog; subjectId?: string; chapterId?: string; sessionId?: string; minutes?: number }) {
  const { toast } = useFeedback();
  const subjects = useLiveQuery(() => db.subjects.orderBy("order").toArray(), []) ?? [];
  const allChapters = useLiveQuery(() => db.chapters.toArray(), []) ?? [];
  const { draft, set, setDraft, errors, setErrors } = useDraft(() => ({
    date: log?.date ?? todayKey(), minutes: (log?.minutes ?? minutes ?? "") as number | "", subjectId: log?.subjectId ?? subjectId ?? "",
    chapterId: log?.chapterId ?? chapterId ?? "", goal: log?.goal ?? "", work: log?.work ?? "", difficulties: log?.difficulties ?? "",
    result: log?.result ?? "", nextReview: log?.nextReview ?? "", chapterStatus: "" as ChapterStatus | "",
  }), open);
  const chapters = allChapters.filter((c) => c.subjectId === draft.subjectId).sort((a, b) => a.order - b.order);
  const subject = subjects.find((s) => s.id === draft.subjectId);
  const chapter = chapters.find((c) => c.id === draft.chapterId);

  const save = async () => {
    const e: Record<string, string> = {};
    if (!draft.subjectId) e.subjectId = "Choisis une matière.";
    setErrors(e);
    if (Object.keys(e).length) return;
    const { chapterStatus, ...rest } = draft;
    await saveLog<StudyLog>("studyLogs", { ...rest, id: log?.id, minutes: num(draft.minutes), chapterId: draft.chapterId || undefined, nextReview: draft.nextReview || undefined, sessionId: log?.sessionId ?? sessionId },
      { activityId: ACTIVITY_IDS.study, label: `Révisions · ${subject?.name ?? ""}${chapter ? ` · ${chapter.title}` : ""}`, refType: draft.chapterId ? "chapter" : "subject", refId: draft.chapterId || draft.subjectId });
    if (chapter && (draft.nextReview || chapterStatus)) {
      await db.chapters.put(touch({ ...chapter, nextReview: draft.nextReview || chapter.nextReview, status: chapterStatus || (chapter.status === "tolearn" ? "inprogress" : chapter.status) }));
    }
    toast(log ? "Séance modifiée" : "Séance de révision enregistrée");
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title={log ? "Modifier la séance" : "Séance de révision"} size="lg"
      footer={<FormFooter onSave={save} onDelete={log ? async () => { await deleteLog("studyLogs", log.id); toast("Séance supprimée"); onClose(); } : undefined} deleteLabel="cette séance" />}>
      <Stack>
        <Grid>
          <Field label="Matière" error={errors.subjectId}>
            <Select value={draft.subjectId} onChange={(e) => setDraft((d) => ({ ...d, subjectId: e.target.value, chapterId: "" }))}>
              <option value="">Choisir…</option>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </Field>
          <Field label="Chapitre">
            <Select value={draft.chapterId} onChange={(e) => set("chapterId", e.target.value)} disabled={!chapters.length}>
              <option value="">{chapters.length ? "—" : "Aucun chapitre"}</option>
              {chapters.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </Select>
          </Field>
          <Field label="Date"><Input type="date" value={draft.date} onChange={(e) => set("date", e.target.value)} /></Field>
          <Field label="Durée (minutes)"><NumberInput value={draft.minutes} onChange={(v) => set("minutes", v)} /></Field>
        </Grid>
        <Field label="Objectif"><Input value={draft.goal} onChange={(e) => set("goal", e.target.value)} placeholder="Comprendre le routage inter-VLAN" /></Field>
        <Field label="Travail effectué"><Textarea value={draft.work} onChange={(e) => set("work", e.target.value)} /></Field>
        <Field label="Difficultés"><Textarea value={draft.difficulties} onChange={(e) => set("difficulties", e.target.value)} /></Field>
        <Field label="Résultat"><Input value={draft.result} onChange={(e) => set("result", e.target.value)} placeholder="Exercice réussi, 14/20…" /></Field>
        {chapter && (
          <Field label="Où en est ce chapitre ?">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(Object.keys(CHAPTER_STATUS) as ChapterStatus[]).map((s) => {
                const active = (draft.chapterStatus || chapter.status) === s;
                return <button key={s} type="button" onClick={() => set("chapterStatus", s)} className={`tap h-10 rounded-2xl text-[13px] font-semibold ${active ? "text-ink" : "text-muted"}`} style={{ background: active ? CHAPTER_STATUS[s].color : "#FAF7F2" }}>{CHAPTER_STATUS[s].label}</button>;
              })}
            </div>
          </Field>
        )}
        <Field label="Prochaine révision">
          <div className="mb-2 flex flex-wrap gap-2">
            {REVIEW_PRESETS.map((p) => (
              <button key={p.d} type="button" onClick={() => set("nextReview", addDaysKey(draft.date, p.d))} className={`tap h-9 rounded-full px-3 text-xs font-semibold ${draft.nextReview === addDaysKey(draft.date, p.d) ? "bg-sand text-ink" : "bg-cream text-muted"}`}>{p.l}</button>
            ))}
          </div>
          <Input type="date" value={draft.nextReview} onChange={(e) => set("nextReview", e.target.value)} />
        </Field>
      </Stack>
    </Sheet>
  );
}
