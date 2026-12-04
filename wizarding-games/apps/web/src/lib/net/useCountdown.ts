"use client";

import { useEffect, useState } from "react";
import type { TournamentConnection } from "./connection.ts";

/**
 * Temps restant avant une échéance fixée par le serveur (`phaseEndsAt`, en heure serveur),
 * converti avec l'horloge synchronisée : tous les appareils affichent le même décompte.
 * En pause, le serveur fournit lui-même le temps restant figé.
 */
export function useCountdown(
  connection: TournamentConnection | null,
  deadline: number,
  paused: boolean,
  pausedRemainingMs: number,
  intervalMs = 100,
): number {
  const compute = () => (paused ? pausedRemainingMs : connection && deadline ? connection.clock.remaining(deadline) : 0);
  const [remaining, setRemaining] = useState(compute);
  useEffect(() => {
    setRemaining(compute());
    if (paused || !deadline) return;
    const t = setInterval(() => setRemaining(compute()), intervalMs);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connection, deadline, paused, pausedRemainingMs, intervalMs]);
  return remaining;
}
