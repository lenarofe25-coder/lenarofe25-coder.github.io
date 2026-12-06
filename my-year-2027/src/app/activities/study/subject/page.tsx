"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { BellRing, FileText, Pencil, Play, Plus } from "lucide-react";
import { useAppData } from "@/lib/data";
import { db, touch } from "@/lib/db";
import { fmtDuration, shortDate, todayKey } from "@/lib/dates";
import { nextChapterReview, type Grade } from "@/lib/srs";
import { note20 } from "@/lib/stats";
import { ACTIVITY_IDS } from "@/lib/seed";
import type { Chapter, ChapterStatus, StudyItem, StudyItemKind } from "@/lib/types";
import { CHAPTER_STATUS, ChapterSheet, StudyItemSheet, StudyLogSheet, SubjectSheet } from "@/components/forms/study";
import { EmptyState, Loading, PageHeader, Section, Tabs } from "@/components/ui/layout";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { useFeedback } from "@/components/ui/feedback";
import { useTimerControls } from "@/components/timer";

export default function SubjectPage() {
  return <Suspense fallback={<Loading />}><SubjectDetail /></Suspense>;
}

const ORDER: ChapterStatus[] = ["tolearn", "inprogress", "toreview", "mastered"];

function SubjectDetail() {
  const params = useSearchParams();
  const id = params.get("id") ?? "";
  const data = useAppData();
  const router = useRouter();
  const { toast } = useFeedback();
  const { start } = useTimerControls();
  const [tab, setTab] = useState<"chapters" | "exercises" | "mocks" | "sessions">("chapters");
  const [chapterEdit, setChapterEdit] = useState<{ c?: Chapter } | null>(null);
  const [reviewCh, setReviewCh] = useState<Chapter | null>(null);
  const [item, setItem] = useState<{ i?: StudyItem; kind: StudyItemKind } | null>(null);
  const [logFor, setLogFor] = useState<{ chapterId?: string } | null>(null);
  const [editSubject, setEditSubject] = useState(false);

  useEffect(() => {
    const ch = params.get("ch");
    if (ch && data) { const c = data.chapters.find((x) => x.id === ch); if (c) setReviewCh(c); }
  }, [params, data?.chapters.length]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!data) return <Loading />;
  const sub = data.subjects.find((s) => s.id === id);
  if (!sub) return <div><PageHeader back="/activities/study/" title="Matière introuvable" /><EmptyState illustration="cap" title="Cette matière n’existe plus" /></div>;
  const chapters = data.chapters.filter((c) => c.subjectId === id).sort((a, b) => a.order - b.order);
  const items = data.studyItems.filter((i) => i.subjectId === id).sort((a, b) => b.date.localeCompare(a.date));
  const logs = data.studyLogs.filter((l) => l.subjectId === id).sort((a, b) => b.date.localeCompare(a.date));
  const chapterIds = new Set(chapters.map((c) => c.id));
  const seconds = data.sessions.filter((s) => (s.refType === "subject" && s.refId === id) || (s.refType === "chapter" && chapterIds.has(s.refId ?? ""))).reduce((a, s) => a + s.seconds, 0);
  const graded = items.filter((i) => i.score != null);
  const avg = graded.length ? graded.reduce((a, g) => a + note20(g.score ?? 0, g.outOf), 0) / graded.length : null;

  const cycle = async (c: Chapter) => {
    const next = ORDER[(ORDER.indexOf(c.status) + 1) % ORDER.length];
    await db.chapters.put(touch({ ...c, status: next }));
  };
  const review = async (c: Chapter, g: Grade) => {
    const r = nextChapterReview(c.srsBox ?? 0, g);
    const status: ChapterStatus = g === "again" || g === "hard" ? "toreview" : r.box >= 5 ? "mastered" : c.status === "tolearn" ? "inprogress" : c.status === "toreview" ? "inprogress" : c.status;
    await db.chapters.put(touch({ ...c, srsBox: r.box, nextReview: r.nextReview, status }));
    toast(`Prochaine révision : ${shortDate(r.nextReview)}`);
    setReviewCh(null);
  };

  return (
    <div>
      <PageHeader back="/activities/study/" eyebrow="BTS SIO · SISR" title={sub.name} action={<Button size="icon" variant="outline" aria-label="Modifier la matière" onClick={() => setEditSubject(true)}><Pencil size={17} /></Button>} />
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-[1.4rem] p-3" style={{ background: `color-mix(in oklab, ${sub.color} 35%, #FFFDFA)` }}><p className="font-display text-2xl text-ink">{chapters.filter((c) => c.status === "mastered").length}/{chapters.length}</p><p className="text-[11.5px] font-semibold text-cocoa">maîtrisés</p></div>
        <div className="rounded-[1.4rem] bg-cream p-3"><p className="font-display text-2xl text-ink">{fmtDuration(seconds, { compact: true })}</p><p className="text-[11.5px] font-semibold text-cocoa">de révision</p></div>
        <div className="rounded-[1.4rem] bg-cream p-3"><p className="font-display text-2xl text-ink">{avg != null ? avg.toFixed(1).replace(".", ",") : "—"}</p><p className="text-[11.5px] font-semibold text-cocoa">moyenne /20</p></div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button onClick={() => start({ activityId: ACTIVITY_IDS.study, label: `Révisions · ${sub.name}`, refType: "subject", refId: sub.id })}><Play size={14} fill="currentColor" /> Réviser</Button>
        <Button variant="soft" onClick={() => setLogFor({})}><Plus size={15} /> Séance</Button>
      </div>
      <div className="mt-6">
        <Tabs value={tab} onChange={setTab} items={[
          { value: "chapters", label: "Chapitres", count: chapters.length },
          { value: "exercises", label: "Exercices", count: items.filter((i) => i.kind === "exercise").length },
          { value: "mocks", label: "Examens blancs", count: items.filter((i) => i.kind === "mock").length },
          { value: "sessions", label: "Séances", count: logs.length },
        ]} />
      </div>
      <div className="mt-5">
        {tab === "chapters" && (
          <>
            {chapters.length === 0 ? <EmptyState compact illustration="cap" title="Aucun chapitre" text="Ajoute tes chapitres : cours, fiche de révision, statut et rappels." /> : (
              <ul className="space-y-2">
                {chapters.map((c) => (
                  <li key={c.id} className="paper flex items-center gap-3 p-3">
                    <button onClick={() => cycle(c)} title="Changer le statut" className="tap shrink-0 rounded-full px-3 py-1.5 text-[11.5px] font-semibold text-ink" style={{ background: CHAPTER_STATUS[c.status].color }}>{CHAPTER_STATUS[c.status].label}</button>
                    <button onClick={() => setChapterEdit({ c })} className="min-w-0 flex-1 text-left">
                      <p className="text-[14px] font-semibold leading-snug text-ink">{c.title}</p>
                      <p className="flex items-center gap-2 text-[11.5px] text-muted">
                        {(c.course || c.sheet) && <span className="inline-flex items-center gap-0.5"><FileText size={11} />{c.sheet ? "fiche" : "cours"}</span>}
                        {c.nextReview && <span className={`inline-flex items-center gap-0.5 ${c.nextReview <= todayKey() ? "font-semibold text-[#A2506B]" : ""}`}><BellRing size={11} />{shortDate(c.nextReview)}{c.reminderTime ? ` ${c.reminderTime}` : ""}</span>}
                      </p>
                    </button>
                    <Button size="sm" variant="outline" onClick={() => setReviewCh(c)}>Revoir</Button>
                  </li>
                ))}
              </ul>
            )}
            <Button variant="ghost" className="mt-3 w-full" onClick={() => setChapterEdit({})}><Plus size={16} /> Ajouter un chapitre</Button>
          </>
        )}
        {(tab === "exercises" || tab === "mocks") && (
          <>
            {items.filter((i) => i.kind === (tab === "mocks" ? "mock" : "exercise")).length === 0 ? <EmptyState compact illustration="notebook" title={tab === "mocks" ? "Aucun examen blanc" : "Aucun exercice"} /> : (
              <ul className="divide-y divide-line/70 overflow-hidden rounded-3xl border border-line bg-paper">
                {items.filter((i) => i.kind === (tab === "mocks" ? "mock" : "exercise")).map((i) => (
                  <li key={i.id}><button onClick={() => setItem({ i, kind: i.kind })} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-cream/60">
                    <div className="min-w-0 flex-1"><p className="truncate text-[14px] font-semibold text-ink">{i.title}</p><p className="text-[12px] text-muted">{shortDate(i.date)}{i.chapterId ? ` · ${chapters.find((c) => c.id === i.chapterId)?.title ?? ""}` : ""}</p></div>
                    {i.score != null ? <span className="font-display text-xl text-ink">{String(i.score).replace(".", ",")}<span className="text-sm text-muted">/{i.outOf}</span></span> : <span className="text-[12px] text-muted">non noté</span>}
                  </button></li>
                ))}
              </ul>
            )}
            <Button variant="ghost" className="mt-3 w-full" onClick={() => setItem({ kind: tab === "mocks" ? "mock" : "exercise" })}><Plus size={16} /> Ajouter</Button>
          </>
        )}
        {tab === "sessions" && (
          logs.length === 0 ? <EmptyState compact illustration="cap" title="Aucune séance" /> : (
            <ul className="space-y-2">
              {logs.map((l) => (
                <li key={l.id} className="paper p-4">
                  <p className="text-[14px] font-semibold text-ink">{shortDate(l.date)}{l.minutes ? ` · ${fmtDuration(l.minutes * 60)}` : ""}{l.chapterId ? ` · ${chapters.find((c) => c.id === l.chapterId)?.title ?? ""}` : ""}</p>
                  {l.goal && <p className="text-[13px] text-cocoa">🎯 {l.goal}</p>}
                  {l.work && <p className="text-[13px] text-cocoa">{l.work}</p>}
                  {l.difficulties && <p className="text-[12.5px] text-muted">Difficultés : {l.difficulties}</p>}
                </li>
              ))}
            </ul>
          )
        )}
      </div>

      <Sheet open={!!reviewCh} onClose={() => setReviewCh(null)} title={reviewCh?.title} subtitle="Révision espacée : comment ça s’est passé ?" size="md">
        {reviewCh && (
          <div className="space-y-4 pt-1">
            {reviewCh.sheet ? <div className="whitespace-pre-wrap rounded-3xl bg-beige/70 p-4 text-[14.5px] leading-relaxed text-ink">{reviewCh.sheet}</div> : <p className="rounded-2xl bg-cream p-4 text-sm text-muted">Pas encore de fiche de révision pour ce chapitre.</p>}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {([["again", "À reprendre", "#F3D9DF"], ["hard", "Difficile", "#F4EBDD"], ["good", "Bien", "#E6DDF0"], ["easy", "Facile", "#DCE5D7"]] as [Grade, string, string][]).map(([g, l, c]) => (
                <button key={g} onClick={() => review(reviewCh, g)} className="tap h-12 rounded-2xl text-[13px] font-semibold text-ink" style={{ background: c }}>{l}</button>
              ))}
            </div>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => { setChapterEdit({ c: reviewCh }); setReviewCh(null); }}>Ouvrir le chapitre</Button>
              <Button variant="soft" className="flex-1" onClick={() => { start({ activityId: ACTIVITY_IDS.study, label: `Révisions · ${reviewCh.title}`, refType: "chapter", refId: reviewCh.id }); setReviewCh(null); }}><Play size={14} fill="currentColor" /> Chrono</Button>
            </div>
          </div>
        )}
      </Sheet>
      <ChapterSheet open={!!chapterEdit} onClose={() => setChapterEdit(null)} chapter={chapterEdit?.c} subjectId={id} />
      <StudyItemSheet open={!!item} onClose={() => setItem(null)} item={item?.i} subjectId={id} kind={item?.kind} />
      <StudyLogSheet open={!!logFor} onClose={() => setLogFor(null)} subjectId={id} chapterId={logFor?.chapterId} />
      <SubjectSheet open={editSubject} onClose={() => { setEditSubject(false); }} subject={sub} />
    </div>
  );
}
