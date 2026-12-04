import type { PlayerView } from "@wg/shared";
import type { ReactNode } from "react";
import type { TournamentConnection } from "@/lib/net/connection";
import { Divider } from "@/components/ui/Ornaments";

export interface StepProps {
  me: PlayerView;
  players: PlayerView[];
  connection: TournamentConnection | null;
  /** Passer à l'étape suivante. */
  onNext: () => void;
}

export function StepTitle({ kicker, title, children }: { kicker: string; title: string; children?: ReactNode }) {
  return (
    <div className="mb-5 text-center">
      <p className="smallcaps text-sm text-gold-400">{kicker}</p>
      <h2 className="title text-gilded mt-1 text-4xl">{title.replace(/ ([?!:])/g, "\u00a0$1")}</h2>
      <Divider className="mx-auto mt-2 w-48" />
      {children && <p className="mt-2 text-lg leading-snug text-ivory-200/85 italic">{children}</p>}
    </div>
  );
}

/** Choix en texte : étiquette de laiton quand il est retenu, filet doré sinon. */
export function Chip({ active, onClick, children, disabled }: { active: boolean; onClick: () => void; children: ReactNode; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      className={`min-h-11 rounded-[2px] px-4 text-base transition active:translate-y-px disabled:opacity-40 ${
        active ? "brass font-semibold" : "border border-gold-500/35 bg-black/35 text-ivory-200"
      }`}
    >
      {children}
    </button>
  );
}

/** Touche de couleur (teint, yeux, cheveux…), cerclée d'or quand elle est retenue. */
export function Swatch({ color, active, label, onClick }: { color: string; active: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={`size-11 shrink-0 rounded-full border border-black/60 shadow-[inset_0_-3px_5px_rgb(0_0_0/0.35),0_2px_3px_rgb(0_0_0/0.5)] transition active:scale-95 ${
        active ? "outline-2 outline-offset-[3px] outline-gold-300 outline-double" : ""
      }`}
      style={{ background: color }}
    />
  );
}

export function FieldLabel({ children }: { children: ReactNode }) {
  return (
    <p className="smallcaps mt-5 mb-2 flex items-center gap-3 text-base text-gold-400">
      {children}
      <span className="h-px flex-1 bg-gradient-to-r from-gold-500/50 to-transparent" aria-hidden />
    </p>
  );
}
