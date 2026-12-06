"use client";
import { useLiveQuery } from "dexie-react-hooks";
import { db, stamp, touch } from "@/lib/db";
import { todayKey } from "@/lib/dates";
import { deleteLog, saveLog } from "@/lib/logs";
import { ACTIVITY_IDS } from "@/lib/seed";
import type { KnitLog, KnitProject, KnitStatus } from "@/lib/types";
import { Sheet } from "../ui/sheet";
import { Field, Input, NumberInput, PhotoPicker, Select, TagInput, Textarea } from "../ui/fields";
import { useFeedback } from "../ui/feedback";
import { FormFooter, Grid, Stack, num, useDraft } from "./common";

export const KNIT_STATUS: Record<KnitStatus, string> = { idea: "En projet", inprogress: "En cours", paused: "En pause", finished: "Terminé" };
export const DIFFICULTY = ["", "Débutante", "Facile", "Intermédiaire", "Avancée", "Experte"];
export const KNIT_TYPES = ["Pull", "Gilet", "Écharpe", "Bonnet", "Snood", "Châle", "Chaussettes", "Plaid", "Sac", "Top", "Accessoire", "Amigurumi"];

function emptyProject(): Omit<KnitProject, "id" | "createdAt" | "updatedAt"> {
  return {
    name: "", description: "", type: "", pattern: "", status: "inprogress", difficulty: 2, yarnBrand: "", yarnRef: "", yarnComposition: "",
    yarnColor: "", yarnLot: "", yarnQuantity: 0, needleSize: "", machine: "", rows: 0, stitches: 0, techniques: [], startDate: todayKey(),
  };
}

export function ProjectSheet({ open, onClose, project, onSaved }: { open: boolean; onClose: () => void; project?: KnitProject; onSaved?: (p: KnitProject) => void }) {
  const { toast } = useFeedback();
  const { draft, set, errors, setErrors } = useDraft(() => {
    const p = { ...emptyProject(), ...project };
    return { ...p, yarnQuantity: (p.yarnQuantity || "") as number | "", rows: (p.rows || "") as number | "", stitches: (p.stitches || "") as number | "" };
  }, open);

  const save = async () => {
    const e: Record<string, string> = {};
    if (!draft.name.trim()) e.name = "Donne un nom à ton projet.";
    if (draft.endDate && draft.startDate && draft.endDate < draft.startDate) e.endDate = "La fin est avant le début.";
    setErrors(e);
    if (Object.keys(e).length) return;
    const data = { ...draft, name: draft.name.trim(), yarnQuantity: num(draft.yarnQuantity), rows: num(draft.rows), stitches: num(draft.stitches) };
    if (data.status === "finished" && !data.endDate) data.endDate = todayKey();
    const saved = project ? touch({ ...project, ...data }) : (stamp(data) as KnitProject);
    await db.knitProjects.put(saved);
    toast(project ? "Projet mis à jour" : "Nouveau projet dans ton studio");
    onSaved?.(saved);
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title={project ? "Modifier le projet" : "Nouveau projet"} footer={<FormFooter onSave={save} />} size="lg">
      <Stack>
        <PhotoPicker value={draft.photoId} onChange={(v) => set("photoId", v)} label="Photo du projet" />
        <Field label="Nom" error={errors.name}><Input value={draft.name} onChange={(e) => set("name", e.target.value)} placeholder="Pull torsadé crème" invalid={!!errors.name} /></Field>
        <Grid>
          <Field label="Type de création"><Input value={draft.type} onChange={(e) => set("type", e.target.value)} list="knit-types" placeholder="Pull" /></Field>
          <Field label="Statut"><Select value={draft.status} onChange={(e) => set("status", e.target.value as KnitStatus)}>{Object.entries(KNIT_STATUS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></Field>
        </Grid>
        <datalist id="knit-types">{KNIT_TYPES.map((t) => <option key={t} value={t} />)}</datalist>
        <Field label="Patron"><Input value={draft.pattern} onChange={(e) => set("pattern", e.target.value)} placeholder="Nom ou lien du patron" /></Field>
        <Field label="Niveau de difficulté">
          <div className="flex gap-1.5">{[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" onClick={() => set("difficulty", n)} className={`tap h-10 flex-1 rounded-xl text-xs font-semibold ${n <= draft.difficulty ? "bg-sage text-ink" : "bg-cream text-muted"}`}>{n}</button>
          ))}</div>
          <span className="mt-1 block text-xs text-muted">{DIFFICULTY[draft.difficulty]}</span>
        </Field>
        <Grid>
          <Field label="Début"><Input type="date" value={draft.startDate ?? ""} onChange={(e) => set("startDate", e.target.value || undefined)} /></Field>
          <Field label="Fin" error={errors.endDate}><Input type="date" value={draft.endDate ?? ""} onChange={(e) => set("endDate", e.target.value || undefined)} /></Field>
        </Grid>
        <Field label="Description"><Textarea value={draft.description} onChange={(e) => set("description", e.target.value)} /></Field>

        <p className="eyebrow pt-3">Laine</p>
        <Grid>
          <Field label="Marque"><Input value={draft.yarnBrand} onChange={(e) => set("yarnBrand", e.target.value)} /></Field>
          <Field label="Référence"><Input value={draft.yarnRef} onChange={(e) => set("yarnRef", e.target.value)} /></Field>
          <Field label="Composition"><Input value={draft.yarnComposition} onChange={(e) => set("yarnComposition", e.target.value)} placeholder="100 % mérinos" /></Field>
          <Field label="Couleur"><Input value={draft.yarnColor} onChange={(e) => set("yarnColor", e.target.value)} /></Field>
          <Field label="N° de lot (facultatif)"><Input value={draft.yarnLot} onChange={(e) => set("yarnLot", e.target.value)} /></Field>
          <Field label="Quantité (g)"><NumberInput value={draft.yarnQuantity} onChange={(v) => set("yarnQuantity", v)} /></Field>
        </Grid>
        <p className="eyebrow pt-3">Technique</p>
        <Grid>
          <Field label="Aiguilles"><Input value={draft.needleSize} onChange={(e) => set("needleSize", e.target.value)} placeholder="4 mm" /></Field>
          <Field label="Machine"><Input value={draft.machine} onChange={(e) => set("machine", e.target.value)} placeholder="Aucune" /></Field>
          <Field label="Nombre de rangs"><NumberInput value={draft.rows} onChange={(v) => set("rows", v)} /></Field>
          <Field label="Nombre de mailles"><NumberInput value={draft.stitches} onChange={(v) => set("stitches", v)} /></Field>
        </Grid>
        <Field label="Techniques utilisées" hint="Entrée pour ajouter."><TagInput value={draft.techniques} onChange={(v) => set("techniques", v)} placeholder="Torsades, côtes 2/2…" /></Field>
      </Stack>
    </Sheet>
  );
}

export function KnitLogSheet({ open, onClose, projectId, log, sessionId, minutes }: { open: boolean; onClose: () => void; projectId?: string; log?: KnitLog; sessionId?: string; minutes?: number }) {
  const { toast } = useFeedback();
  const projects = useLiveQuery(() => db.knitProjects.toArray(), []) ?? [];
  const { draft, set, errors, setErrors } = useDraft(() => ({
    projectId: log?.projectId ?? projectId ?? "", date: log?.date ?? todayKey(), photoId: log?.photoId,
    rows: (log?.rows ?? "") as number | "", minutes: (log?.minutes ?? minutes ?? "") as number | "",
    difficulties: log?.difficulties ?? "", techniquesLearned: log?.techniquesLearned ?? [], notes: log?.notes ?? "",
  }), open);
  const project = projects.find((p) => p.id === draft.projectId);

  const save = async () => {
    const e: Record<string, string> = {};
    if (!draft.projectId) e.projectId = "Choisis un projet.";
    setErrors(e);
    if (Object.keys(e).length) return;
    await saveLog<KnitLog>("knitLogs", { ...draft, id: log?.id, rows: num(draft.rows), minutes: num(draft.minutes), sessionId: log?.sessionId ?? sessionId },
      { activityId: ACTIVITY_IDS.knitting, label: project ? `Tricot · ${project.name}` : "Tricot", refType: "knit", refId: draft.projectId });
    if (project && project.status === "idea") await db.knitProjects.put(touch({ ...project, status: "inprogress", startDate: project.startDate ?? draft.date }));
    toast(log ? "Entrée modifiée" : "Progression enregistrée");
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title={log ? "Modifier l’entrée" : "Journal de progression"} subtitle={project?.name}
      footer={<FormFooter onSave={save} onDelete={log ? async () => { await deleteLog("knitLogs", log.id); toast("Entrée supprimée"); onClose(); } : undefined} deleteLabel="cette entrée" />}>
      <Stack>
        {projects.length === 0 ? <p className="rounded-2xl bg-cream p-4 text-sm text-muted">Crée d’abord un projet dans ton studio.</p> : (
          <Field label="Projet" error={errors.projectId}>
            <Select value={draft.projectId} onChange={(e) => set("projectId", e.target.value)}>
              <option value="">Choisir un projet…</option>
              {projects.filter((p) => p.status !== "finished" || p.id === draft.projectId).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
          </Field>
        )}
        <PhotoPicker value={draft.photoId} onChange={(v) => set("photoId", v)} label="Photo d’avancement" />
        <Grid>
          <Field label="Date"><Input type="date" value={draft.date} onChange={(e) => set("date", e.target.value)} /></Field>
          <Field label="Rangs tricotés"><NumberInput value={draft.rows} onChange={(v) => set("rows", v)} /></Field>
        </Grid>
        <Field label="Temps passé (minutes)" hint={sessionId || log?.sessionId ? "Lié à ta séance chronométrée." : "Ajouté automatiquement à ton suivi du temps."}><NumberInput value={draft.minutes} onChange={(v) => set("minutes", v)} /></Field>
        <Field label="Techniques apprises"><TagInput value={draft.techniquesLearned} onChange={(v) => set("techniquesLearned", v)} placeholder="Augmentations, rabattre…" /></Field>
        <Field label="Difficultés"><Textarea value={draft.difficulties} onChange={(e) => set("difficulties", e.target.value)} /></Field>
        <Field label="Notes"><Textarea value={draft.notes} onChange={(e) => set("notes", e.target.value)} /></Field>
      </Stack>
    </Sheet>
  );
}
