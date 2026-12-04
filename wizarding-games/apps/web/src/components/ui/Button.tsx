"use client";

import type { ButtonHTMLAttributes } from "react";

type Variant = "gold" | "ghost" | "danger";

/**
 * Boutons du château :
 * - gold : plaque de laiton vieilli, lettres gravées ;
 * - ghost : cadre de filet doré sur bois sombre ;
 * - danger : cuir sang-de-bœuf.
 * Coins presque droits, petites capitales, pas de halo.
 */
const styles: Record<Variant, string> = {
  gold: "brass hover:brightness-110 active:brightness-95",
  ghost:
    "border border-gold-500/70 bg-black/35 text-gold-300 shadow-[inset_0_0_0_3px_rgb(0_0_0/0.45),inset_0_0_0_4px_rgb(201_164_92/0.35)] hover:bg-black/55",
  danger: "border border-[#2a0606] bg-[#5a1414] text-[#f0d2b8] shadow-[inset_0_1px_0_rgb(255_180_160/0.2),0_2px_4px_rgb(0_0_0/0.6)] hover:bg-[#6a1a1a]",
};

export function Button({ variant = "gold", className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      {...props}
      className={`smallcaps inline-flex min-h-12 items-center justify-center gap-2 rounded-[3px] px-6 text-lg transition active:translate-y-px disabled:cursor-not-allowed disabled:opacity-45 disabled:saturate-50 ${styles[variant]} ${className}`}
    />
  );
}
