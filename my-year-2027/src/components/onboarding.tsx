"use client";
import { motion } from "motion/react";
import { useState } from "react";
import { Button } from "./ui/button";
import { Illustration } from "./glyphs";

export function Onboarding({ onDone }: { onDone: (name: string) => void }) {
  const [name, setName] = useState("");
  const [step, setStep] = useState(0);
  return (
    <div className="fixed inset-0 z-[90] overflow-y-auto bg-cream">
      <div className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(80% 50% at 80% 0%, #F8E9EB, transparent 70%), radial-gradient(70% 50% at 0% 100%, #EFE9F5, transparent 70%)" }} />
      <div className="relative mx-auto flex min-h-dvh max-w-md flex-col px-7" style={{ paddingTop: "max(var(--safe-top), 2rem)", paddingBottom: "max(var(--safe-bottom), 2rem)" }}>
        <motion.div key={step} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="flex flex-1 flex-col">
          {step === 0 ? (
            <>
              <div className="mt-6 flex justify-center"><Illustration name="flowers" size={170} /></div>
              <p className="eyebrow mt-6 text-center">Bienvenue dans</p>
              <h1 className="mt-2 text-center font-display text-6xl font-medium leading-[0.95] text-ink">My Year<br /><em className="text-powder-deep">2027</em></h1>
              <p className="mx-auto mt-5 max-w-xs text-center text-[15px] leading-relaxed text-muted">
                Ton journal, ton planner, tes habitudes et ta progression : lecture, anglais, tricot et BTS, réunis au même endroit.
              </p>
              <div className="mt-auto pt-10"><Button size="lg" className="w-full" onClick={() => setStep(1)}>Commencer</Button></div>
            </>
          ) : (
            <form className="flex flex-1 flex-col" onSubmit={(e) => { e.preventDefault(); if (name.trim()) onDone(name.trim()); }}>
              <p className="eyebrow mt-16">Faisons connaissance</p>
              <h2 className="mt-2 font-display text-5xl font-medium leading-tight text-ink">Comment t’appelles-tu ?</h2>
              <input autoFocus className="field mt-8 h-16 text-center font-display text-3xl" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ton prénom" autoComplete="given-name" />
              <div className="mt-8 space-y-2 rounded-3xl bg-paper/70 p-5 text-sm leading-relaxed text-cocoa">
                <p>Ton planning est déjà prêt :</p>
                <p><strong>Lun · Mer · Ven</strong> — Anglais et lecture</p>
                <p><strong>Mar · Jeu</strong> — Révisions BTS et tricot</p>
                <p><strong>Sam · Dim</strong> — Repos complet</p>
                <p className="pt-1 text-xs text-muted">Tu pourras tout modifier dans Profil → Planning.</p>
              </div>
              <div className="mt-auto pt-10"><Button type="submit" size="lg" className="w-full" disabled={!name.trim()}>Entrer dans mon année</Button></div>
            </form>
          )}
        </motion.div>
      </div>
    </div>
  );
}
