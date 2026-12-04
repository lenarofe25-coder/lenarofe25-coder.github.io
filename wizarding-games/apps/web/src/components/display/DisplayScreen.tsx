"use client";

import { HOUSE_IDS } from "@wg/shared";
import { motion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import { HouseBanners } from "@/components/lobby/HouseBanners";
import { PlayerRoster } from "@/components/lobby/PlayerRoster";
import { ConnectionBadge } from "@/components/ui/ConnectionBadge";
import { getHostKey } from "@/lib/net/credentials";
import { resolveJoinUrl } from "@/lib/net/endpoints";
import { useTournament } from "@/lib/net/useTournament";

/**
 * Écran principal (télévision, 16:9). Il affiche ; il ne pilote aucun joueur.
 * Il se connecte avec la clé d'hôte enregistrée par la page /host sur ce même navigateur.
 */
export function DisplayScreen({ roomCode }: { roomCode: string }) {
  const [hostKey, setHostKey] = useState<string | null | undefined>(undefined);
  useEffect(() => setHostKey(getHostKey(roomCode)), [roomCode]);

  if (hostKey === undefined) return <main className="castle-sky min-h-dvh" />;
  if (hostKey === null) {
    return (
      <main className="castle-sky flex min-h-dvh items-center justify-center p-10 text-center">
        <p className="max-w-xl text-2xl text-ivory-200">
          Ouvre l&apos;écran principal depuis la page hôte de cet ordinateur (bouton « Ouvrir l&apos;écran principal »).
        </p>
      </main>
    );
  }
  return <DisplayLobby roomCode={roomCode} hostKey={hostKey} />;
}

function DisplayLobby({ roomCode, hostKey }: { roomCode: string; hostKey: string }) {
  const { view, connection } = useTournament(roomCode, "display", () => ({ role: "display", hostKey }), { persistent: true });
  const [joinUrl, setJoinUrl] = useState("");
  useEffect(() => {
    void resolveJoinUrl(roomCode).then(setJoinUrl);
  }, [roomCode]);

  const players = view.snapshot?.players ?? [];
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const id of HOUSE_IDS) c[id] = players.filter((p) => p.house === id).length;
    return c;
  }, [players]);

  return (
    <main className="castle-sky relative flex h-dvh flex-col overflow-hidden px-[4vw] py-[3vh]">
      <header className="relative z-10 flex items-start justify-between">
        <div>
          <p className="font-display text-[1.1vw] tracking-[0.5em] text-gold-400/80 uppercase">The Wizarding Games</p>
          <h1 className="text-gilded font-display text-[3.4vw] leading-tight font-bold">Le Tournoi des Quatre Maisons</h1>
        </div>
        <ConnectionBadge status={view.status} />
      </header>

      <div className="relative z-10 mt-[3vh] grid min-h-0 flex-1 grid-cols-[1fr_28vw] gap-[3vw]">
        <section className="flex min-h-0 flex-col">
          <h2 className="mb-[2vh] font-display text-[1.3vw] tracking-[0.3em] text-ivory-200 uppercase">
            Sorciers présents · {players.length} / {view.snapshot?.maxPlayers ?? 12}
          </h2>
          <div className="min-h-0 flex-1 overflow-hidden">
            <PlayerRoster players={players} maxPlayers={view.snapshot?.maxPlayers ?? 12} />
          </div>
          <div className="mt-[2vh]">
            <HouseBanners counts={counts} />
          </div>
        </section>

        <motion.aside
          initial={{ opacity: 0, x: 30 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.9 }}
          className="gilded flex flex-col items-center justify-center rounded-2xl bg-night-900/70 p-[2vw] text-center"
        >
          <p className="font-display text-[1.1vw] tracking-[0.3em] text-ivory-200 uppercase">Rejoindre le tournoi</p>
          <p className="text-gilded my-[2vh] font-display text-[7vw] leading-none font-bold tracking-[0.15em]">{roomCode}</p>
          <p className="text-[1.2vw] text-ivory-200">Sur ton téléphone, connecté au même Wi-Fi :</p>
          <p className="mt-[1vh] font-mono text-[1.15vw] break-all text-gold-300">{joinUrl || "…"}</p>
        </motion.aside>
      </div>

      {view.status !== "connected" && view.message && (
        <div className="absolute inset-x-0 bottom-0 z-20 bg-red-950/80 p-4 text-center text-xl">
          {view.message}{" "}
          {(view.status === "error" || view.status === "closed") && (
            <button className="underline" onClick={() => connection?.retryNow()}>
              Réessayer
            </button>
          )}
        </div>
      )}
    </main>
  );
}
