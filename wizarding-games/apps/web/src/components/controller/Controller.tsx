"use client";

import { HOUSES, isHouseId, JoinError } from "@wg/shared";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { ConnectionBadge } from "@/components/ui/ConnectionBadge";
import { discardConnection } from "@/lib/net/connection";
import { forgetPlayerKey, getPlayerKey } from "@/lib/net/credentials";
import { useTournament } from "@/lib/net/useTournament";

/**
 * Manette personnelle. Elle n'affiche que les informations du joueur qui la tient
 * et n'envoie que ses intentions ; le serveur décide de tout.
 */
export function Controller({ roomCode }: { roomCode: string }) {
  const router = useRouter();
  const [playerKey, setPlayerKey] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    const key = getPlayerKey(roomCode);
    if (!key) router.replace(`/join/${roomCode}`);
    setPlayerKey(key);
  }, [roomCode, router]);

  const { view, connection } = useTournament(
    roomCode,
    "player",
    playerKey ? () => ({ role: "player", playerKey }) : null,
  );

  // Jeton inconnu du serveur (place libérée dans le salon) : on repasse par le formulaire.
  useEffect(() => {
    if (view.status === "error" && view.code === JoinError.NICKNAME_INVALID) {
      forgetPlayerKey(roomCode);
      discardConnection(`player:${roomCode}`);
      router.replace(`/join/${roomCode}`);
    }
    if (view.code === JoinError.KICKED) forgetPlayerKey(roomCode);
  }, [view.status, view.code, roomCode, router]);

  const me = view.snapshot?.players.find((p) => p.id === view.playerId) ?? null;
  const house = me && isHouseId(me.house) ? HOUSES[me.house] : null;
  const playerCount = view.snapshot?.players.length ?? 0;

  return (
    <main
      className="castle-sky controller-surface flex min-h-dvh flex-col px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]"
      style={house ? { boxShadow: `inset 0 6px 0 ${house.primary}` } : undefined}
    >
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display text-[0.65rem] tracking-[0.35em] text-gold-400/80 uppercase">Salle {roomCode}</p>
          <p className="truncate font-display text-2xl font-bold text-ivory-50">{me?.nickname ?? "…"}</p>
          <p className="text-sm text-ivory-200/70">{house ? house.name : "Maison à choisir"}</p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <ConnectionBadge status={view.status} />
          <p className="font-display text-sm text-gold-300">{me?.score ?? 0} pts</p>
        </div>
      </header>

      <section className="flex flex-1 flex-col items-center justify-center text-center">
        {view.status === "closed" || (view.status === "error" && view.code !== JoinError.NICKNAME_INVALID) ? (
          <div className="flex flex-col items-center gap-6">
            <p className="text-xl text-ivory-200">{view.message}</p>
            {view.code !== JoinError.KICKED && view.code !== JoinError.GAME_STARTED && (
              <Button onClick={() => connection?.retryNow()}>Reprendre ici</Button>
            )}
            <Button variant="ghost" onClick={() => router.push("/")}>
              Menu principal
            </Button>
          </div>
        ) : (
          <>
            <p className="font-display text-xs tracking-[0.4em] text-gold-400 uppercase">Objectif</p>
            <p className="mt-3 text-2xl text-ivory-50">Regarde le grand écran : le tournoi va bientôt commencer.</p>
            <p className="mt-6 text-ivory-200/70">
              {playerCount} sorcier{playerCount > 1 ? "s" : ""} dans la salle
              {view.snapshot && !view.snapshot.hostConnected && " · écran principal hors ligne"}
            </p>
            {view.status === "reconnecting" && <p className="mt-4 text-amber-200">{view.message}</p>}
          </>
        )}
      </section>
    </main>
  );
}
