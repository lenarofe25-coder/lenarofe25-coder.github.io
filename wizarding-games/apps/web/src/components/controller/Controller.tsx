"use client";

import { HOUSES, JoinError, MAGIC_COLORS, isHouseId, isMagicColor } from "@wg/shared";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Avatar, avatarFromPlayer } from "@/components/art/Avatar";
import { Button } from "@/components/ui/Button";
import { ConnectionBadge } from "@/components/ui/ConnectionBadge";
import { discardConnection } from "@/lib/net/connection";
import { forgetPlayerKey, getPlayerKey } from "@/lib/net/credentials";
import { useTournament } from "@/lib/net/useTournament";
import { CeremonyPad } from "./CeremonyPad";
import { ArenaPad } from "./ArenaPads";
import { DuelPad } from "./DuelPad";
import { FinalPad } from "./FinalPad";
import { Gamepad } from "./Gamepad";
import { RejectionToast } from "./RejectionToast";
import { WizardBuilder } from "./WizardBuilder";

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

  const { view, connection } = useTournament(roomCode, "player", playerKey ? () => ({ role: "player", playerKey }) : null);

  // Jeton inconnu du serveur (place libérée dans le salon) : on repasse par le formulaire.
  useEffect(() => {
    if (view.status === "error" && view.code === JoinError.NICKNAME_INVALID) {
      forgetPlayerKey(roomCode);
      discardConnection(`player:${roomCode}`);
      router.replace(`/join/${roomCode}`);
    }
    if (view.code === JoinError.KICKED) forgetPlayerKey(roomCode);
  }, [view.status, view.code, roomCode, router]);

  const snapshot = view.snapshot;
  const me = snapshot?.players.find((p) => p.id === view.playerId) ?? null;
  const house = me && isHouseId(me.house) ? HOUSES[me.house] : null;
  const magic = me && isMagicColor(me.color) ? MAGIC_COLORS[me.color].hex : "#e2c06d";
  const failed = view.status === "closed" || (view.status === "error" && view.code !== JoinError.NICKNAME_INVALID);

  // Manette de jeu ou de cérémonie : écran fixe, sans défilement (un glissement ne doit jamais faire défiler la page).
  const padMode = !failed && !!snapshot && !!me && (me.ready || snapshot.phase !== "lobby");
  let body: React.ReactNode;
  if (failed) {
    body = (
      <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
        <p className="text-xl text-ivory-200">{view.message}</p>
        {view.code !== JoinError.KICKED && view.code !== JoinError.GAME_STARTED && <Button onClick={() => connection?.retryNow()}>Reprendre ici</Button>}
        <Button variant="ghost" onClick={() => router.push("/")}>
          Menu principal
        </Button>
      </div>
    );
  } else if (!snapshot || !me) {
    body = <p className="m-auto text-xl text-ivory-200 italic">{view.message ?? "Le hibou cherche la salle…"}</p>;
  } else if (snapshot.phase === "lobby") {
    body = me.ready ? (
      <Gamepad me={me} connection={connection} magic={magic} />
    ) : (
      <WizardBuilder me={me} players={snapshot.players} connection={connection} rejection={view.lastRejection} />
    );
  } else if (snapshot.phase === "playing") {
    body =
      snapshot.game === "duel" ? (
        <DuelPad me={me} snapshot={snapshot} connection={connection} magic={magic} />
      ) : (
        <ArenaPad me={me} snapshot={snapshot} connection={connection} magic={magic} secret={view.secret} />
      );
  } else if (snapshot.phase === "final") {
    body = <FinalPad me={me} snapshot={snapshot} connection={connection} magic={magic} />;
  } else if (snapshot.phase === "hall") {
    body = <Gamepad me={me} connection={connection} magic={magic} betweenGames />;
  } else {
    body = <CeremonyPad me={me} snapshot={snapshot} connection={connection} magic={magic} />;
  }

  return (
    <main
      className={`castle-sky controller-surface flex ${padMode ? "h-dvh overflow-hidden" : "min-h-dvh"} flex-col px-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] short:pt-2 short:pb-2`}
      style={house ? { boxShadow: `inset 0 4px 0 ${house.primary}, inset 0 5px 0 #c9a45c` } : undefined}
    >
      <header className="mb-3 flex items-center gap-3 short:mb-1 tight:mb-1.5">
        {me && (
          <div className="brass size-14 shrink-0 rounded-full p-[3px] short:size-10 tight:size-12">
            <div className="size-full overflow-hidden rounded-full" style={{ background: house ? house.primary : "#2a2018" }}>
              <ControllerMedallion me={me} />
            </div>
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="smallcaps text-xs text-gold-400">Salle {roomCode}</p>
          <p className="title truncate text-2xl text-ivory-50">{me?.nickname ?? "…"}</p>
          <p className="truncate text-sm text-ivory-200/70 italic short:hidden tight:text-xs">
            {house ? house.name : "Maison à choisir"}
            {snapshot && ` · ${snapshot.players.length} sorcier${snapshot.players.length > 1 ? "s" : ""}`}
            {snapshot && !snapshot.hostConnected && " · écran principal hors ligne"}
          </p>
        </div>
        <ConnectionBadge status={view.status} />
      </header>
      {view.status === "reconnecting" && <p className="mb-2 text-center text-base text-gold-300 italic">{view.message}</p>}
      {body}
      <RejectionToast rejection={view.lastRejection} />
    </main>
  );
}

function ControllerMedallion({ me }: { me: Parameters<typeof avatarFromPlayer>[0] }) {
  const { characterName, ...art } = avatarFromPlayer(me);
  return <Avatar {...art} framing="face" className="size-full" title={characterName || undefined} />;
}
