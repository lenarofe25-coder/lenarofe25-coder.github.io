"use client";

import { ClientMessage, isRoomCode, MIN_PLAYERS, RECOMMENDED_MIN_PLAYERS, type PlayerView } from "@wg/shared";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { PlayerRoster } from "@/components/lobby/PlayerRoster";
import { Button } from "@/components/ui/Button";
import { ConnectionBadge } from "@/components/ui/ConnectionBadge";
import { Frame } from "@/components/ui/Frame";
import { getHostKey, saveHostKey } from "@/lib/net/credentials";
import { createRoom, resolveJoinUrl } from "@/lib/net/endpoints";
import { useTournament } from "@/lib/net/useTournament";

/** Page hôte : création de la salle, puis pilotage (ouvrir l'écran, gérer les joueurs). */
export function HostConsole() {
  const router = useRouter();
  const params = useSearchParams();
  const roomParam = params.get("room");
  const roomCode = roomParam && isRoomCode(roomParam) ? roomParam : null;
  const [hostKey, setHostKey] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  useEffect(() => {
    setHostKey(roomCode ? getHostKey(roomCode) : null);
  }, [roomCode]);

  const onCreate = useCallback(async () => {
    setCreating(true);
    setCreateError(null);
    try {
      const { roomCode: code, hostKey: key } = await createRoom();
      saveHostKey(code, key);
      router.replace(`/host?room=${code}`);
    } catch (error) {
      setCreateError(error instanceof Error ? error.message : "Création impossible.");
    } finally {
      setCreating(false);
    }
  }, [router]);

  if (!roomCode) {
    return (
      <main className="castle-sky flex min-h-dvh items-center justify-center p-6">
        <Frame title="Nouveau tournoi" className="w-full max-w-lg text-center">
          <p className="mb-6 text-lg text-ivory-200">
            Crée la salle sur l&apos;ordinateur relié à la télévision. Les joueurs la rejoindront avec leur téléphone.
          </p>
          <Button onClick={onCreate} disabled={creating} className="w-full">
            {creating ? "Création…" : "Créer la salle"}
          </Button>
          {createError && <p className="mt-4 text-red-300">{createError}</p>}
        </Frame>
      </main>
    );
  }

  if (hostKey === null) {
    return (
      <main className="castle-sky flex min-h-dvh items-center justify-center p-6">
        <Frame title={`Salle ${roomCode}`} className="w-full max-w-lg text-center">
          <p className="mb-6 text-lg text-ivory-200">Ce navigateur n&apos;est pas l&apos;hôte de cette salle.</p>
          <Button onClick={() => router.replace("/host")}>Créer une nouvelle salle</Button>
        </Frame>
      </main>
    );
  }

  return <HostLobby roomCode={roomCode} hostKey={hostKey} />;
}

function HostLobby({ roomCode, hostKey }: { roomCode: string; hostKey: string }) {
  const { view, connection } = useTournament(roomCode, "host", () => ({ role: "host", hostKey }), { persistent: true });
  const [joinUrl, setJoinUrl] = useState<string>("");
  const snapshot = view.snapshot;
  const players = snapshot?.players ?? [];

  useEffect(() => {
    void resolveJoinUrl(roomCode).then(setJoinUrl);
  }, [roomCode]);

  const kick = (player: PlayerView) => {
    if (window.confirm(`Retirer ${player.nickname} de la salle ?`)) {
      connection?.send(ClientMessage.KICK, { playerId: player.id });
    }
  };

  return (
    <main className="castle-sky min-h-dvh p-6 sm:p-10">
      <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-display text-xs tracking-[0.4em] text-gold-400/80 uppercase">Panneau de l&apos;hôte</p>
          <h1 className="text-gilded font-display text-4xl font-bold">Salle {roomCode}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <ConnectionBadge status={view.status} />
          <Button variant="ghost" onClick={() => window.open(`/display/${roomCode}`, "wg-display")}>
            Ouvrir l&apos;écran principal
          </Button>
        </div>
      </header>

      {view.message && view.status !== "connected" && (
        <p className="mx-auto mt-4 max-w-6xl rounded-md border border-amber-400/30 bg-amber-500/10 p-3 text-amber-100">
          {view.message}{" "}
          {(view.status === "error" || view.status === "closed") && (
            <button className="underline" onClick={() => connection?.retryNow()}>
              Réessayer
            </button>
          )}
        </p>
      )}

      <div className="mx-auto mt-8 grid max-w-6xl gap-6 lg:grid-cols-[1fr_20rem]">
        <Frame title={`Joueurs ${players.length} / ${snapshot?.maxPlayers ?? 12}`}>
          <PlayerRoster players={players} maxPlayers={snapshot?.maxPlayers ?? 12} onKick={snapshot?.phase === "lobby" ? kick : undefined} />
        </Frame>
        <Frame title="Invitation">
          <p className="text-ivory-200">Sur chaque téléphone, ouvrir :</p>
          <p className="mt-2 rounded bg-night-950/70 p-3 font-mono text-sm break-all text-gold-300">{joinUrl || "…"}</p>
          <p className="mt-4 text-ivory-200">ou saisir le code</p>
          <p className="text-gilded font-display text-5xl font-bold tracking-[0.3em]">{roomCode}</p>
          <p className="mt-6 text-sm text-ivory-200/60">
            {MIN_PLAYERS} joueurs minimum, {RECOMMENDED_MIN_PLAYERS} ou plus conseillés pour le tournoi complet.
          </p>
        </Frame>
      </div>
    </main>
  );
}
