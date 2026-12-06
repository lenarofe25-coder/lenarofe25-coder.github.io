"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { CheckCircle2, Pencil, Play, Plus, Trash2 } from "lucide-react";
import { useAppData } from "@/lib/data";
import { db, touch } from "@/lib/db";
import { fmtDuration, longDate, shortDate, todayKey } from "@/lib/dates";
import { deleteLog } from "@/lib/logs";
import { deleteMedia } from "@/lib/media";
import { ACTIVITY_IDS } from "@/lib/seed";
import type { KnitLog } from "@/lib/types";
import { DIFFICULTY, KNIT_STATUS, KnitLogSheet, ProjectSheet } from "@/components/forms/knitting";
import { KnitPhoto } from "@/components/knit-photo";
import { EmptyState, Loading, PageHeader, Section } from "@/components/ui/layout";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress";
import { useFeedback } from "@/components/ui/feedback";
import { useTimerControls } from "@/components/timer";

export default function ProjectPage() {
  return <Suspense fallback={<Loading />}><Project /></Suspense>;
}

function Project() {
  const id = useSearchParams().get("id") ?? "";
  const data = useAppData();
  const router = useRouter();
  const { confirm, toast } = useFeedback();
  const { start } = useTimerControls();
  const [edit, setEdit] = useState(false);
  const [log, setLog] = useState<{ log?: KnitLog } | null>(null);
  if (!data) return <Loading />;
  const p = data.knitProjects.find((x) => x.id === id);
  if (!p) return <div><PageHeader back="/activities/knitting/" title="Projet introuvable" /><EmptyState illustration="yarn" title="Ce projet n’existe plus" /></div>;
  const logs = data.knitLogs.filter((l) => l.projectId === p.id).sort((a, b) => b.date.localeCompare(a.date));
  const rows = logs.reduce((a, l) => a + l.rows, 0);
  const seconds = data.sessions.filter((s) => s.refType === "knit" && s.refId === p.id).reduce((a, s) => a + s.seconds, 0);
  const learned = [...new Set(logs.flatMap((l) => l.techniquesLearned))];
  const info: [string, string | number | undefined][] = [
    ["Type", p.type], ["Patron", p.pattern], ["Difficulté", DIFFICULTY[p.difficulty]], ["Début", p.startDate && longDate(p.startDate)], ["Fin", p.endDate && longDate(p.endDate)],
    ["Marque de laine", p.yarnBrand], ["Référence", p.yarnRef], ["Composition", p.yarnComposition], ["Couleur", p.yarnColor], ["N° de lot", p.yarnLot],
    ["Quantité", p.yarnQuantity ? `${p.yarnQuantity} g` : ""], ["Aiguilles", p.needleSize], ["Machine", p.machine], ["Rangs", p.rows || ""], ["Mailles", p.stitches || ""],
  ];
  const remove = async () => {
    if (!(await confirm({ title: "Supprimer ce projet ?", message: "Le projet et son journal seront supprimés. Le temps chronométré reste compté.", confirm: "Supprimer", danger: true }))) return;
    for (const l of logs) { await deleteLog("knitLogs", l.id); }
    await deleteMedia([p.photoId, ...logs.map((l) => l.photoId)]);
    await db.knitProjects.delete(p.id);
    toast("Projet supprimé");
    router.replace("/activities/knitting/");
  };
  const finish = async () => {
    await db.knitProjects.put(touch({ ...p, status: "finished", endDate: p.endDate ?? todayKey() }));
    toast("Projet terminé, bravo !");
  };
  return (
    <div>
      <PageHeader back="/activities/knitting/" eyebrow={KNIT_STATUS[p.status]} title={p.name} action={<Button size="icon" variant="outline" aria-label="Modifier" onClick={() => setEdit(true)}><Pencil size={17} /></Button>} />
      <div className="grid gap-5 lg:grid-cols-2">
        <KnitPhoto id={p.photoId} name={p.name} className="aspect-[4/3] rounded-[2rem]" />
        <div>
          <div className="paper p-5">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-2xl bg-[#EDF1EA] p-3"><p className="font-display text-2xl text-ink">{fmtDuration(seconds, { compact: true })}</p><p className="text-[11px] text-muted">temps passé</p></div>
              <div className="rounded-2xl bg-[#EDF1EA] p-3"><p className="font-display text-2xl text-ink">{rows}</p><p className="text-[11px] text-muted">rangs notés</p></div>
              <div className="rounded-2xl bg-[#EDF1EA] p-3"><p className="font-display text-2xl text-ink">{logs.length}</p><p className="text-[11px] text-muted">entrées</p></div>
            </div>
            {p.rows > 0 && <div className="mt-4"><div className="mb-1 flex justify-between text-[12px] text-muted"><span>{rows} / {p.rows} rangs</span><span>{Math.min(100, Math.round((rows / p.rows) * 100))} %</span></div><ProgressBar value={(rows / p.rows) * 100} color="#4A8043" /></div>}
            {p.status !== "finished" && (
              <div className="mt-4 grid grid-cols-2 gap-2">
                <Button onClick={() => start({ activityId: ACTIVITY_IDS.knitting, label: `Tricot · ${p.name}`, refType: "knit", refId: p.id })}><Play size={14} fill="currentColor" /> Chrono</Button>
                <Button variant="soft" onClick={() => setLog({})}><Plus size={15} /> Progression</Button>
                <Button variant="outline" className="col-span-2" onClick={finish}><CheckCircle2 size={16} /> Marquer comme terminé</Button>
              </div>
            )}
          </div>
          {p.description && <p className="mt-4 px-1 text-[14px] leading-relaxed text-cocoa">{p.description}</p>}
        </div>
      </div>
      <Section title="Fiche technique">
        <dl className="paper grid grid-cols-2 gap-x-4 gap-y-3 p-5 text-[13.5px] sm:grid-cols-3">
          {info.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt className="text-[12px] text-muted">{k}</dt><dd className="font-semibold text-ink">{v}</dd></div>)}
          {p.techniques.length > 0 && <div className="col-span-full"><dt className="text-[12px] text-muted">Techniques utilisées</dt><dd className="mt-1 flex flex-wrap gap-1.5">{p.techniques.map((t) => <span key={t} className="rounded-full bg-[#EDF1EA] px-2.5 py-1 text-[12.5px] font-medium text-cocoa">{t}</span>)}</dd></div>}
        </dl>
      </Section>
      {learned.length > 0 && <Section title="Techniques apprises"><div className="flex flex-wrap gap-2">{learned.map((t) => <span key={t} className="rounded-full bg-sage px-3 py-1.5 text-[13px] font-semibold text-ink">{t}</span>)}</div></Section>}
      <Section title="Journal de progression" action={<Button size="sm" variant="soft" onClick={() => setLog({})}><Plus size={14} /> Entrée</Button>}>
        {logs.length === 0 ? <p className="rounded-2xl bg-cream px-4 py-3 text-sm text-muted">Aucune entrée pour l’instant.</p> : (
          <ol className="relative space-y-4 border-l-2 border-dashed border-sage/60 pl-5">
            {logs.map((l) => (
              <li key={l.id} className="relative">
                <span className="absolute -left-[27px] top-3 h-3 w-3 rounded-full border-2 border-paper bg-sage-deep" />
                <button onClick={() => setLog({ log: l })} className="paper flex w-full gap-3 p-3 text-left">
                  {l.photoId && <KnitPhoto id={l.photoId} className="h-20 w-20 shrink-0 rounded-2xl" />}
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-semibold text-ink">{shortDate(l.date)}{l.rows ? ` · +${l.rows} rangs` : ""}{l.minutes ? ` · ${fmtDuration(l.minutes * 60)}` : ""}</p>
                    {l.notes && <p className="mt-0.5 text-[13px] text-cocoa">{l.notes}</p>}
                    {l.difficulties && <p className="mt-0.5 text-[12.5px] text-muted">Difficultés : {l.difficulties}</p>}
                    {l.techniquesLearned.length > 0 && <p className="mt-0.5 text-[12.5px] text-sage-deep">Appris : {l.techniquesLearned.join(", ")}</p>}
                  </div>
                </button>
              </li>
            ))}
          </ol>
        )}
      </Section>
      <div className="mt-10 flex justify-center"><Button variant="ghost" className="text-[#A34C4C]" onClick={remove}><Trash2 size={16} /> Supprimer ce projet</Button></div>
      <ProjectSheet open={edit} onClose={() => setEdit(false)} project={p} />
      <KnitLogSheet open={!!log} onClose={() => setLog(null)} log={log?.log} projectId={p.id} />
    </div>
  );
}
