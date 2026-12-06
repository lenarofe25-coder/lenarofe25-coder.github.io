"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Archive, ArchiveRestore, Bell, CalendarDays, ChevronRight, Download, HardDrive, Pencil, Plus, RotateCcw, Smartphone, Upload } from "lucide-react";
import { useAppData, updateProfile } from "@/lib/data";
import { db, touch } from "@/lib/db";
import { WEEKDAYS } from "@/lib/dates";
import { downloadBlob, exportAll, importAll, requestPersistence, resetAll, storageInfo } from "@/lib/backup";
import { cleanOrphanMedia } from "@/lib/media";
import type { Activity, Ambience, Goals } from "@/lib/types";
import { Loading, PageHeader, Section } from "@/components/ui/layout";
import { Button } from "@/components/ui/button";
import { Field, Input, NumberInput, PhotoPicker } from "@/components/ui/fields";
import { useFeedback } from "@/components/ui/feedback";
import { ActivitySheet } from "@/components/forms/planner";
import { ActivityIcon } from "@/components/glyphs";
import { cn } from "@/lib/cn";

const GOALS: { key: keyof Goals; label: string; unit: string }[] = [
  { key: "books", label: "Livres à terminer", unit: "livres" },
  { key: "pages", label: "Pages à lire", unit: "pages" },
  { key: "words", label: "Mots anglais à apprendre", unit: "mots" },
  { key: "knitProjects", label: "Projets de tricot", unit: "projets" },
  { key: "studyHours", label: "Heures de révision BTS", unit: "h" },
  { key: "chapters", label: "Chapitres à maîtriser", unit: "chapitres" },
  { key: "hours", label: "Heures investies au total", unit: "h" },
];

const AMBIENCES: { value: Ambience; label: string; colors: string[] }[] = [
  { value: "poudre", label: "Poudré", colors: ["#DCAEBB", "#F8E9EB", "#B97389"] },
  { value: "lavande", label: "Lavande", colors: ["#C7B7D8", "#EFE9F5", "#8F79B3"] },
  { value: "sauge", label: "Sauge", colors: ["#A9B9A1", "#EDF1EA", "#71896A"] },
];

export default function ProfilePage() {
  const data = useAppData();
  const { toast, confirm } = useFeedback();
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [goals, setGoals] = useState<Record<string, number | "">>({});
  const [weekly, setWeekly] = useState<number | "">("");
  const [storage, setStorage] = useState<Awaited<ReturnType<typeof storageInfo>>>(null);
  const [activity, setActivity] = useState<{ a?: Activity } | null>(null);
  const [busy, setBusy] = useState(false);
  const [standalone, setStandalone] = useState(true);

  useEffect(() => {
    if (!data) return;
    setName(data.profile.firstName);
    setGoals({ ...data.profile.goals });
    setWeekly(Math.round(data.profile.weeklyGoalMinutes / 60 * 10) / 10);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.profile.updatedAt]);
  useEffect(() => {
    storageInfo().then(setStorage);
    setStandalone(window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true);
  }, []);
  if (!data) return <Loading />;
  const p = data.profile;

  const saveGoals = async () => {
    const g = { ...p.goals };
    for (const { key } of GOALS) { const v = goals[key]; if (v !== "" && v != null && v >= 0) g[key] = Math.round(Number(v)); }
    await updateProfile({ goals: g, weeklyGoalMinutes: weekly === "" ? p.weeklyGoalMinutes : Math.round(Number(weekly) * 60) });
    toast("Objectifs enregistrés");
  };
  const doExport = async (media: boolean) => {
    setBusy(true);
    try {
      const blob = await exportAll({ includeMedia: media });
      downloadBlob(blob, `my-year-2027-${new Date().toISOString().slice(0, 10)}${media ? "" : "-sans-photos"}.json`);
      toast("Sauvegarde téléchargée");
    } catch (e) { toast((e as Error).message, "error"); } finally { setBusy(false); }
  };
  const doImport = async (file: File) => {
    if (!(await confirm({ title: "Importer cette sauvegarde ?", message: "Toutes les données actuelles seront remplacées par celles du fichier. Pense à exporter d’abord si besoin.", confirm: "Importer et remplacer", danger: true }))) return;
    setBusy(true);
    try {
      const r = await importAll(file);
      toast(`${r.records} éléments et ${r.media} médias importés`);
    } catch (e) { toast((e as Error).message, "error"); } finally { setBusy(false); }
  };
  const toggleNotif = async () => {
    if (p.notifications) return updateProfile({ notifications: false });
    if (!("Notification" in window)) return toast("Notifications non disponibles ici. Sur iPhone, installe d’abord l’app sur l’écran d’accueil.", "info");
    const perm = await Notification.requestPermission();
    if (perm === "granted") { await updateProfile({ notifications: true }); toast("Rappels activés"); }
    else toast("Notifications refusées dans les réglages", "error");
  };
  const toggleRest = (d: number) => updateProfile({ restDays: p.restDays.includes(d) ? p.restDays.filter((x) => x !== d) : [...p.restDays, d].sort() });

  return (
    <div>
      <PageHeader eyebrow="Profile" title={<>Mon <em className="text-[var(--accent-deep)]">profil</em></>} />
      <section className="paper-tint flex items-center gap-5 p-5">
        <div className="w-24 shrink-0"><PhotoPicker value={p.photoId} onChange={(id) => updateProfile({ photoId: id })} label="Photo" aspect="aspect-square" className="rounded-full" /></div>
        <div className="min-w-0 flex-1 space-y-2">
          <Field label="Prénom"><Input value={name} onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() && name.trim() !== p.firstName && updateProfile({ firstName: name.trim() }).then(() => toast("Prénom enregistré"))} /></Field>
          <Field label="Année suivie">
            <div className="flex gap-2">{[p.year - 1, p.year, p.year + 1].filter((y) => y >= 2026).map((y) => <button key={y} onClick={() => updateProfile({ year: y })} className={cn("tap h-10 flex-1 rounded-full text-sm font-semibold", y === p.year ? "bg-cocoa text-cream" : "bg-paper text-muted")}>{y}</button>)}</div>
          </Field>
        </div>
      </section>

      {!standalone && (
        <div className="mt-4 flex gap-3 rounded-[1.6rem] border border-dashed border-powder bg-paper p-4 text-sm text-cocoa">
          <Smartphone size={20} className="mt-0.5 shrink-0 text-powder-deep" />
          <p><strong className="text-ink">Installer sur iPhone :</strong> dans Safari, touche <em>Partager</em> puis <em>Sur l’écran d’accueil</em>. L’app s’ouvrira en plein écran, avec son icône, et fonctionnera hors ligne.</p>
        </div>
      )}

      <Section eyebrow={`Mes objectifs ${p.year}`} title="Objectifs annuels">
        <div className="paper p-5">
          <div className="grid grid-cols-2 gap-3">
            {GOALS.map((g) => <Field key={g.key} label={g.label}><NumberInput value={goals[g.key] ?? ""} onChange={(v) => setGoals({ ...goals, [g.key]: v })} /></Field>)}
            <Field label="Objectif hebdo (heures)"><NumberInput value={weekly} onChange={setWeekly} step={0.5} /></Field>
          </div>
          <Button className="mt-4 w-full" onClick={saveGoals}>Enregistrer mes objectifs</Button>
        </div>
      </Section>

      <Section eyebrow="Préférences visuelles" title="Ambiance">
        <div className="grid grid-cols-3 gap-3">
          {AMBIENCES.map((a) => (
            <button key={a.value} onClick={() => updateProfile({ ambience: a.value })} className={cn("tap rounded-[1.5rem] border-2 bg-paper p-3 text-left", p.ambience === a.value ? "border-cocoa" : "border-transparent")}>
              <div className="flex -space-x-2">{a.colors.map((c) => <span key={c} className="h-8 w-8 rounded-full border-2 border-paper" style={{ background: c }} />)}</div>
              <p className="mt-2 text-sm font-semibold text-ink">{a.label}</p>
            </button>
          ))}
        </div>
        <div className="paper mt-3 divide-y divide-line/70">
          <Toggle label="Animations réduites" checked={p.reduceMotion} onChange={(v) => updateProfile({ reduceMotion: v })} />
          <Toggle label="Rappels et notifications" sub="Révisions, mots à revoir, habitudes avec une heure" checked={p.notifications} onChange={toggleNotif} icon={<Bell size={16} />} />
        </div>
      </Section>

      <Section eyebrow="Organisation" title="Planning et repos">
        <Link href="/profile/schedule/" className="tap paper flex items-center gap-4 p-4">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-ink)]"><CalendarDays size={20} /></span>
          <span className="flex-1"><span className="block font-semibold text-ink">Planning hebdomadaire</span><span className="block text-[13px] text-muted">{data.schedule.length} séances par semaine · déplacer, ajouter, modifier</span></span>
          <ChevronRight size={18} className="text-muted" />
        </Link>
        <div className="paper mt-3 p-4">
          <p className="mb-2 text-[13px] font-semibold text-cocoa">Jours de repos (jamais comptés comme ratés)</p>
          <div className="grid grid-cols-7 gap-1.5">
            {WEEKDAYS.map((w) => <button key={w.iso} onClick={() => toggleRest(w.iso)} className={cn("tap h-11 rounded-2xl text-[13px] font-semibold", p.restDays.includes(w.iso) ? "bg-lavender text-ink" : "bg-cream text-muted")}>{w.short}</button>)}
          </div>
        </div>
      </Section>

      <Section eyebrow="Gestion des activités" title="Mes activités" action={<Button size="sm" variant="soft" onClick={() => setActivity({})}><Plus size={14} /> Activité</Button>}>
        <ul className="paper divide-y divide-line/70">
          {data.activities.map((a) => (
            <li key={a.id} className={cn("flex items-center gap-3 px-4 py-3", a.archived && "opacity-50")}>
              <span className="grid h-10 w-10 place-items-center rounded-full text-ink" style={{ background: a.color }}><ActivityIcon icon={a.icon} size={18} /></span>
              <span className="min-w-0 flex-1"><span className="block truncate font-semibold text-ink">{a.name}</span><span className="block text-[12px] text-muted">{a.kind === "custom" ? "Activité personnelle" : "Activité préconfigurée"}{a.archived ? " · archivée" : ""}</span></span>
              <button onClick={() => setActivity({ a })} aria-label="Modifier" className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-cream"><Pencil size={15} /></button>
              <button onClick={() => db.activities.put(touch({ ...a, archived: !a.archived }))} aria-label={a.archived ? "Réactiver" : "Archiver"} className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-cream">{a.archived ? <ArchiveRestore size={15} /> : <Archive size={15} />}</button>
            </li>
          ))}
        </ul>
        <p className="mt-2 px-1 text-xs text-muted">Archiver masque une activité des choix sans effacer son historique.</p>
      </Section>

      <Section eyebrow="Données" title="Sauvegarde">
        <div className="paper space-y-3 p-5">
          <p className="text-sm text-cocoa">Tes données restent sur cet appareil (stockage local, hors ligne). Exporte régulièrement une copie pour la garder en sécurité ou changer d’appareil.</p>
          <p className="text-[12.5px] text-muted">Dernier export : {p.lastExportAt ? new Date(p.lastExportAt).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" }) : "jamais"}</p>
          <div className="grid grid-cols-2 gap-2">
            <Button disabled={busy} onClick={() => doExport(true)}><Download size={16} /> Exporter</Button>
            <Button disabled={busy} variant="outline" onClick={() => fileRef.current?.click()}><Upload size={16} /> Importer</Button>
          </div>
          <button disabled={busy} onClick={() => doExport(false)} className="w-full text-center text-[12.5px] font-semibold text-muted underline-offset-2 hover:underline">Exporter sans les photos (fichier plus léger)</button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) doImport(f); }} />
          {storage && (
            <div className="flex items-center gap-3 rounded-2xl bg-cream p-3 text-[12.5px] text-cocoa">
              <HardDrive size={16} className="shrink-0 text-muted" />
              <span className="flex-1">{(storage.usage / 1024 / 1024).toFixed(1).replace(".", ",")} Mo utilisés · {storage.persisted ? "stockage protégé" : "stockage standard"}</span>
              {!storage.persisted && <button className="font-semibold text-[var(--accent-ink)]" onClick={async () => { const ok = await requestPersistence(); toast(ok ? "Stockage protégé" : "Le navigateur n’a pas accordé la protection (installe l’app pour l’obtenir)", ok ? "success" : "info"); storageInfo().then(setStorage); }}>Protéger</button>}
            </div>
          )}
          <button className="w-full text-center text-[12px] text-muted hover:underline" onClick={async () => { const n = await cleanOrphanMedia(); toast(n ? `${n} média${n > 1 ? "s" : ""} inutilisé${n > 1 ? "s" : ""} supprimé${n > 1 ? "s" : ""}` : "Rien à nettoyer", "info"); storageInfo().then(setStorage); }}>Nettoyer les photos inutilisées</button>
        </div>
      </Section>

      <Section title="Zone sensible">
        <div className="rounded-[1.75rem] border border-[#E9CFCF] bg-[#FBF3F2] p-5">
          <p className="text-sm text-cocoa">Réinitialiser efface toutes tes données (séances, livres, mots, projets, journal, photos) et remet l’application à zéro.</p>
          <Button variant="danger" className="mt-3 w-full" onClick={async () => {
            if (await confirm({ title: "Tout réinitialiser ?", message: "Cette action est définitive. Exporte une sauvegarde avant si tu veux garder tes données.", confirm: "Tout effacer", danger: true, requireText: "EFFACER" })) {
              await resetAll();
              toast("Application réinitialisée");
              window.location.href = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/`;
            }
          }}><RotateCcw size={16} /> Réinitialiser les données</Button>
        </div>
      </Section>
      <p className="mt-8 text-center font-display text-lg italic text-muted">My Year {p.year} · fait avec soin</p>
      <ActivitySheet open={!!activity} onClose={() => setActivity(null)} activity={activity?.a} />
    </div>
  );
}

function Toggle({ label, sub, checked, onChange, icon }: { label: string; sub?: string; checked: boolean; onChange: (v: boolean) => void; icon?: React.ReactNode }) {
  return (
    <button role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="flex w-full items-center gap-3 px-4 py-3.5 text-left">
      {icon && <span className="text-muted">{icon}</span>}
      <span className="flex-1"><span className="block text-[15px] font-semibold text-ink">{label}</span>{sub && <span className="block text-[12px] text-muted">{sub}</span>}</span>
      <span className={cn("relative h-7 w-12 rounded-full transition-colors", checked ? "bg-[var(--accent-deep)]" : "bg-line")}>
        <span className={cn("absolute top-0.5 h-6 w-6 rounded-full bg-paper shadow transition-all", checked ? "left-[1.4rem]" : "left-0.5")} />
      </span>
    </button>
  );
}
