import type { PlayerView } from "@wg/shared";
import type { ReactNode } from "react";
import type { TournamentConnection } from "@/lib/net/connection";

export interface StepProps {
  me: PlayerView;
  players: PlayerView[];
  connection: TournamentConnection | null;
  /** Passer à l'étape suivante. */
  onNext: () => void;
}

export function StepTitle({ kicker, title, children }: { kicker: string; title: string; children?: ReactNode }) {
  return (
    <div className="mb-4 text-center">
      <p className="font-display text-[0.65rem] tracking-[0.4em] text-gold-400/80 uppercase">{kicker}</p>
      <h2 className="mt-1 font-deco text-2xl text-gold-300">{title}</h2>
      {children && <p className="mt-1 font-fell text-base text-ivory-200/80 italic">{children}</p>}
    </div>
  );
}

/** Pastille de choix (texte) ; `active` = valeur actuelle. */
export function Chip({ active, onClick, children, disabled }: { active: boolean; onClick: () => void; children: ReactNode; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      className={`min-h-11 rounded-full border px-4 text-sm transition active:scale-95 disabled:opacity-40 ${
        active ? "border-gold-300 bg-gold-400/20 text-gold-300 shadow-[0_0_16px_-4px_rgb(226_192_109/0.8)]" : "border-ivory-200/20 bg-night-900/60 text-ivory-200"
      }`}
    >
      {children}
    </button>
  );
}

/** Pastille de couleur. */
export function Swatch({ color, active, label, onClick }: { color: string; active: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={`size-11 shrink-0 rounded-full border-2 transition active:scale-90 ${active ? "scale-110 border-gold-300 shadow-[0_0_14px_rgb(226_192_109/0.9)]" : "border-black/40"}`}
      style={{ background: color }}
    />
  );
}

export function FieldLabel({ children }: { children: ReactNode }) {
  return <p className="mt-4 mb-2 font-display text-[0.7rem] tracking-[0.3em] text-gold-400/90 uppercase">{children}</p>;
}
