"use client";

import { HALL } from "@wg/shared";
import { useEffect, useState, type ReactNode } from "react";

/**
 * Scène fixe de 1600 × 900 (coordonnées de la Grande Salle partagées avec le serveur),
 * mise à l'échelle pour remplir l'écran en 16:9, avec bandes noires si besoin.
 */
export function Stage({ children }: { children: ReactNode }) {
  const [scale, setScale] = useState(0);
  useEffect(() => {
    const fit = () => setScale(Math.min(window.innerWidth / HALL.width, window.innerHeight / HALL.height));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  return (
    <main className="flex h-dvh w-screen items-center justify-center overflow-hidden bg-black">
      <div style={{ width: HALL.width * scale, height: HALL.height * scale }} className="relative overflow-hidden">
        <div
          className="absolute top-0 left-0 origin-top-left"
          style={{ width: HALL.width, height: HALL.height, transform: `scale(${scale})`, visibility: scale ? "visible" : "hidden" }}
        >
          {children}
        </div>
      </div>
    </main>
  );
}
