import type { ReactNode } from "react";

/** Panneau à cadre doré, fond de nuit translucide. */
export function Frame({ children, className = "", title }: { children: ReactNode; className?: string; title?: string }) {
  return (
    <section className={`gilded rounded-xl bg-night-900/70 p-6 backdrop-blur-sm ${className}`}>
      {title && (
        <h2 className="mb-4 flex items-center gap-3 font-display text-sm tracking-[0.3em] text-gold-400 uppercase">
          <span className="h-px flex-1 bg-gradient-to-r from-transparent to-gold-500/50" />
          {title}
          <span className="h-px flex-1 bg-gradient-to-l from-transparent to-gold-500/50" />
        </h2>
      )}
      {children}
    </section>
  );
}
