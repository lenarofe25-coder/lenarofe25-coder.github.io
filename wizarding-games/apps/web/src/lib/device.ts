"use client";

import { useCallback, useEffect, useState } from "react";
import type { TournamentConnection } from "./net/connection";

interface WakeLockSentinelLike {
  release(): Promise<void>;
  addEventListener(type: "release", listener: () => void): void;
}

/**
 * Garde l'écran du téléphone allumé tant que `active` est vrai (API Screen Wake Lock :
 * Chrome Android, Safari iOS 16.4+). Le navigateur relâche le verrou quand la page passe
 * en arrière-plan : on le redemande au retour. Retourne vrai si le verrou est actif.
 */
export function useWakeLock(active: boolean): boolean {
  const [locked, setLocked] = useState(false);
  useEffect(() => {
    const api = (navigator as Navigator & { wakeLock?: { request(type: "screen"): Promise<WakeLockSentinelLike> } }).wakeLock;
    if (!active || !api) return;
    let sentinel: WakeLockSentinelLike | null = null;
    let cancelled = false;
    const acquire = async () => {
      if (cancelled || document.visibilityState !== "visible" || sentinel) return;
      try {
        sentinel = await api.request("screen");
        if (cancelled) {
          void sentinel.release();
          return;
        }
        setLocked(true);
        sentinel.addEventListener("release", () => {
          sentinel = null;
          setLocked(false);
        });
      } catch {
        // Refusé (économie d'énergie, page non visible) : on réessaiera au prochain retour au premier plan.
        setLocked(false);
      }
    };
    void acquire();
    const onVisible = () => void acquire();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      void sentinel?.release().catch(() => undefined);
      setLocked(false);
    };
  }, [active]);
  return locked;
}

/** Plein écran (Android ; l'iPhone ne le permet pas pour une page web : `supported` est alors faux). */
export function useFullscreen() {
  const [supported, setSupported] = useState(false);
  const [active, setActive] = useState(false);
  useEffect(() => {
    setSupported(!!document.fullscreenEnabled);
    const onChange = () => setActive(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onChange);
    onChange();
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);
  const toggle = useCallback(async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen({ navigationUI: "hide" });
    } catch {
      // Refusé par le navigateur : la manette reste utilisable sans plein écran.
    }
  }, []);
  return { supported, active, toggle };
}

/** Aller-retour réseau mesuré avec le serveur (médiane des derniers pings), rafraîchi toutes les 2 s. */
export function useLatency(connection: TournamentConnection | null): number | null {
  const [rtt, setRtt] = useState<number | null>(null);
  useEffect(() => {
    if (!connection) return;
    const read = () => setRtt(connection.clock.sampleCount > 0 ? Math.round(connection.clock.recentRtt) : null);
    read();
    const t = setInterval(read, 2000);
    return () => clearInterval(t);
  }, [connection]);
  return rtt;
}
