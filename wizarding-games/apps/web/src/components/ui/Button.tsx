"use client";

import type { ButtonHTMLAttributes } from "react";

type Variant = "gold" | "ghost" | "danger";

const styles: Record<Variant, string> = {
  gold:
    "bg-gradient-to-b from-gold-300 via-gold-400 to-gold-600 text-night-950 shadow-[0_0_30px_-6px_rgb(226_192_109/0.7)] hover:brightness-110",
  ghost: "border border-gold-400/50 text-gold-300 hover:bg-gold-400/10",
  danger: "border border-red-400/50 text-red-200 hover:bg-red-500/15",
};

export function Button({ variant = "gold", className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      {...props}
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-md px-6 font-display text-sm font-bold tracking-[0.18em] uppercase transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 ${styles[variant]} ${className}`}
    />
  );
}
