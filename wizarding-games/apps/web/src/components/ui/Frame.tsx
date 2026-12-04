import type { ReactNode } from "react";
import { Corners, Divider } from "./Ornaments";

type Material = "wood" | "stone" | "parchment";

/** Panneau ancien : bois sombre, pierre ou parchemin, filet doré et fleurons d'angle. */
export function Frame({ children, className = "", title, material = "wood" }: { children: ReactNode; className?: string; title?: string; material?: Material }) {
  const parchment = material === "parchment";
  const surface = parchment ? "parchment inked" : `${material === "stone" ? "stone" : "dark-wood"} gilded`;
  return (
    <section className={`relative rounded-[3px] px-6 pt-6 pb-6 ${surface} ${className}`}>
      <Corners color={parchment ? "#6e4a1c" : "#c9a45c"} />
      {title && (
        <header className="mb-4 text-center">
          <h2 className={`title text-3xl ${parchment ? "text-ink" : "text-gilded"}`}>{title}</h2>
          <Divider className="mx-auto mt-1 max-w-56" color={parchment ? "#6e4a1c" : "#c9a45c"} />
        </header>
      )}
      {children}
    </section>
  );
}
