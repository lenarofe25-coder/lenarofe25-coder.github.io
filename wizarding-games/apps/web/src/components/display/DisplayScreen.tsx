"use client";

import { isHouseId, stageHouse, startBlocker, type HouseId } from "@wg/shared";
import { useEffect, useMemo, useState } from "react";
import { ConnectionBadge } from "@/components/ui/ConnectionBadge";
import { getHostKey } from "@/lib/net/credentials";
import { resolveJoinUrl } from "@/lib/net/endpoints";
import { useTournament } from "@/lib/net/useTournament";
import { CeremonyOverlay } from "./CeremonyOverlay";
import { EventFeed } from "./EventFeed";
import { GreatHall } from "./GreatHall";
import { HallWizards } from "./HallWizards";
import { InvitationPanel } from "./InvitationPanel";
import { Stage } from "./Stage";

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

  const snapshot = view.snapshot;
  const players = useMemo(() => snapshot?.players ?? [], [snapshot]);
  const counts = useMemo(() => {
    const c: Partial<Record<HouseId, number>> = {};
    for (const p of players) if (isHouseId(p.house)) c[p.house] = (c[p.house] ?? 0) + 1;
    return c;
  }, [players]);
  const inLobby = !snapshot || snapshot.phase === "lobby";
  const ready = players.filter((p) => p.ready).length;
  const blocker = startBlocker(players);

  return (
    <Stage>
      <GreatHall counts={counts} highlight={snapshot ? stageHouse(snapshot.stage) : null} />
      <HallWizards players={players} connection={connection} dimmed={!inLobby} />

      {inLobby && (
        <>
          <div className="absolute top-[24px] left-[30px]" style={{ zIndex: 3000 }}>
            <p className="font-display text-[16px] tracking-[0.5em] text-gold-400/90 uppercase">The Wizarding Games</p>
            <h1 className="text-gilded font-deco text-[44px] leading-[1.05] drop-shadow-[0_4px_8px_rgb(0_0_0/0.9)]">
              Le Tournoi
              <br />
              des Quatre Maisons
            </h1>
            <p className="mt-2 max-w-[500px] rounded bg-night-950/80 px-3 py-1 font-fell text-[22px] text-ivory-50 italic">
              {players.length === 0
                ? "La Grande Salle attend ses premiers sorciers…"
                : blocker
                  ? `${ready} / ${players.length} prêts · ${blocker}`
                  : "Tout le monde est prêt ! L'hôte peut lancer le tournoi."}
            </p>
          </div>
          <InvitationPanel roomCode={roomCode} joinUrl={joinUrl} players={players.length} maxPlayers={snapshot?.maxPlayers ?? 12} />
        </>
      )}
      {snapshot && !inLobby && <CeremonyOverlay snapshot={snapshot} connection={connection} />}
      {inLobby && <EventFeed players={players} />}

      <div className="absolute bottom-[16px] left-[20px] opacity-80" style={{ zIndex: 5000 }}>
        <ConnectionBadge status={view.status} />
      </div>
      {view.status !== "connected" && view.message && (
        <div className="absolute inset-x-0 bottom-0 bg-red-950/90 p-4 text-center text-[24px] text-ivory-50" style={{ zIndex: 5000 }}>
          {view.message}{" "}
          {(view.status === "error" || view.status === "closed") && (
            <button className="underline" onClick={() => connection?.retryNow()}>
              Réessayer
            </button>
          )}
        </div>
      )}
    </Stage>
  );
}
