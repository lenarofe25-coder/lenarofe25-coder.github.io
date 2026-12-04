"use client";

import { ClientMessage, HOUSES, isRoomCode, MIN_PLAYERS, RECOMMENDED_MIN_PLAYERS, stageHouse, startBlocker, type PlayerView } from "@wg/shared";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { HogwartsCrest } from "@/components/art/HouseCrest";
import { PlayerRoster } from "@/components/lobby/PlayerRoster";
import { QrCode } from "@/components/scene/QrCode";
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
  const phase = snapshot?.phase ?? "lobby";
  const blocker = startBlocker(players);
  const ready = players.filter((p) => p.ready).length;
  const stageLabel = describeStage(snapshot?.stage ?? "");

  return (
    <main className="castle-sky min-h-dvh p-6 sm:p-10">
      <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <HogwartsCrest motto={false} className="w-16" />
          <div>
            <p className="font-display text-xs tracking-[0.4em] text-gold-400/80 uppercase">Bureau du maître du jeu</p>
            <h1 className="text-gilded font-deco text-4xl">Salle {roomCode}</h1>
          </div>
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

      <section className="gilded mx-auto mt-6 flex max-w-6xl flex-wrap items-center justify-between gap-4 rounded-xl bg-night-900/70 p-5">
        <div>
          <p className="font-display text-xs tracking-[0.3em] text-gold-400 uppercase">Déroulé</p>
          {phase === "lobby" ? (
            <p className="text-lg text-ivory-50">
              Salon ouvert · {ready} / {players.length} prêt{ready > 1 ? "s" : ""}
              <span className="block text-sm text-ivory-200/70">{blocker ?? "Tout le monde est prêt."}</span>
            </p>
          ) : (
            <p className="text-lg text-ivory-50">
              Cérémonie d&apos;ouverture · {stageLabel}
              {snapshot?.paused && <span className="ml-2 rounded bg-amber-500/20 px-2 text-amber-200">en pause</span>}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-3">
          {phase === "lobby" ? (
            <Button onClick={() => connection?.send(ClientMessage.START)} disabled={blocker !== null || view.status !== "connected"} title={blocker ?? undefined}>
              Lancer le tournoi
            </Button>
          ) : (
            <>
              <Button variant="ghost" onClick={() => connection?.send(ClientMessage.PAUSE, { paused: !snapshot?.paused })} disabled={view.status !== "connected"}>
                {snapshot?.paused ? "Reprendre" : "Pause"}
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  if (window.confirm("Arrêter le tournoi et ramener tout le monde dans la Grande Salle ?")) connection?.send(ClientMessage.END);
                }}
                disabled={view.status !== "connected"}
              >
                Arrêter le tournoi
              </Button>
            </>
          )}
        </div>
        {view.lastRejection && <p className="w-full text-sm text-red-300">{view.lastRejection.reason}</p>}
      </section>

      <div className="mx-auto mt-6 grid max-w-6xl gap-6 lg:grid-cols-[1fr_20rem]">
        <Frame title={`Sorciers ${players.length} / ${snapshot?.maxPlayers ?? 12}`}>
          <PlayerRoster players={players} maxPlayers={snapshot?.maxPlayers ?? 12} onKick={phase === "lobby" ? kick : undefined} />
        </Frame>
        <Frame title="Invitation">
          {joinUrl && (
            <div className="parchment mx-auto mb-4 w-48 rounded p-2">
              <QrCode value={joinUrl} />
            </div>
          )}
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

function describeStage(stage: string): string {
  const house = stageHouse(stage);
  if (house) return `présentation de ${HOUSES[house].name}`;
  if (stage === "opening") return "ouverture";
  if (stage === "finale") return "réunion des maisons";
  if (stage === "done") return "terminée (épreuves à venir)";
  return "…";
}
