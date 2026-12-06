"use client";

import { ClientMessage, HOUSE_IDS, HOUSES, isRoomCode, isSkippableStage, MIN_PLAYERS, RECOMMENDED_MIN_PLAYERS, stageHouse, startBlocker, type PlayerView } from "@wg/shared";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { HogwartsCrest } from "@/components/art/HouseCrest";
import { PlayerRoster } from "@/components/lobby/PlayerRoster";
import { QrCode } from "@/components/scene/QrCode";
import { Button } from "@/components/ui/Button";
import { ConnectionBadge } from "@/components/ui/ConnectionBadge";
import { Frame } from "@/components/ui/Frame";
import { Corners } from "@/components/ui/Ornaments";
import { getHostKey, saveHostKey } from "@/lib/net/credentials";
import { createRoom } from "@/lib/net/endpoints";
import { useJoinUrl } from "@/lib/net/useJoinUrl";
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
        <Frame title="Nouveau tournoi" material="parchment" className="w-full max-w-lg text-center">
          <p className="mb-6 text-xl">
            Crée la salle sur l&apos;ordinateur relié à la télévision. Les joueurs la rejoindront avec leur téléphone.
          </p>
          <Button onClick={onCreate} disabled={creating} className="w-full">
            {creating ? "Création…" : "Créer la salle"}
          </Button>
          {createError && <p className="mt-4 font-semibold text-burgundy-700">{createError}</p>}
        </Frame>
      </main>
    );
  }

  if (hostKey === null) {
    return (
      <main className="castle-sky flex min-h-dvh items-center justify-center p-6">
        <Frame title={`Salle ${roomCode}`} material="parchment" className="w-full max-w-lg text-center">
          <p className="mb-6 text-xl">Ce navigateur n&apos;est pas l&apos;hôte de cette salle.</p>
          <Button onClick={() => router.replace("/host")}>Créer une nouvelle salle</Button>
        </Frame>
      </main>
    );
  }

  return <HostLobby roomCode={roomCode} hostKey={hostKey} />;
}

function HostLobby({ roomCode, hostKey }: { roomCode: string; hostKey: string }) {
  const { view, connection } = useTournament(roomCode, "host", () => ({ role: "host", hostKey }), { persistent: true });
  const { joinUrl, addresses, current, choose, local } = useJoinUrl(roomCode);
  const snapshot = view.snapshot;
  const players = snapshot?.players ?? [];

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
    <main className="castle-sky min-h-dvh p-5 sm:p-10">
      <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <HogwartsCrest motto={false} className="w-16" />
          <div>
            <p className="smallcaps text-sm text-gold-400">Bureau du maître du jeu</p>
            <h1 className="title text-gilded text-5xl">Salle {roomCode}</h1>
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
        <p className="parchment mx-auto mt-4 max-w-6xl p-3 text-lg">
          {view.message}{" "}
          {(view.status === "error" || view.status === "closed") && (
            <button className="underline" onClick={() => connection?.retryNow()}>
              Réessayer
            </button>
          )}
        </p>
      )}

      <section className="dark-wood gilded relative mx-auto mt-6 flex max-w-6xl flex-wrap items-center justify-between gap-4 rounded-[3px] px-7 py-5">
        <Corners />
        <div>
          <p className="smallcaps text-sm text-gold-400">Déroulé du tournoi</p>
          {phase === "lobby" ? (
            <p className="text-xl text-ivory-50">
              Salon ouvert · {ready} sur {players.length} prêt{ready > 1 ? "s" : ""}
              <span className="block text-base text-ivory-200/75 italic">{blocker ?? "Tout le monde est prêt."}</span>
            </p>
          ) : phase === "hall" ? (
            <p className="text-xl text-ivory-50" data-host-phase="hall">
              Grande Salle, entre deux épreuves
              <span className="block text-base text-ivory-200/75 italic">
                {snapshot?.round ?? 0} épreuve{(snapshot?.round ?? 0) > 1 ? "s" : ""} jouée{(snapshot?.round ?? 0) > 1 ? "s" : ""} · les entrées restent fermées
              </span>
            </p>
          ) : (
            <p className="text-xl text-ivory-50" data-host-phase={phase} data-host-stage={snapshot?.stage}>
              {phase === "playing" ? "Duel de sorciers" : "Cérémonie d'ouverture"} · {stageLabel}
              {phase === "playing" && snapshot?.stage === "fight" && (
                <span className="ml-2 text-base text-ivory-200/80 italic">({players.filter((p) => !p.out).length} en lice)</span>
              )}
              {snapshot?.paused && <span className="smallcaps ml-3 text-base text-gold-300">— en pause</span>}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-3">
          {phase === "lobby" ? (
            <Button onClick={() => connection?.send(ClientMessage.START)} disabled={blocker !== null || view.status !== "connected"} title={blocker ?? undefined}>
              Lancer le tournoi
            </Button>
          ) : phase === "hall" ? (
            <>
              <Button onClick={() => connection?.send(ClientMessage.PLAY, { game: "duel" })} disabled={view.status !== "connected"}>
                Lancer le Duel de sorciers
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  if (window.confirm("Terminer le tournoi ? Tout le monde revient au salon, les inscriptions rouvrent.")) connection?.send(ClientMessage.END);
                }}
                disabled={view.status !== "connected"}
              >
                Terminer le tournoi
              </Button>
            </>
          ) : (
            <>
              <Button variant="ghost" onClick={() => connection?.send(ClientMessage.PAUSE, { paused: !snapshot?.paused })} disabled={view.status !== "connected"}>
                {snapshot?.paused ? "Reprendre" : "Pause"}
              </Button>
              <Button
                variant="ghost"
                onClick={() => connection?.send(ClientMessage.SKIP)}
                disabled={view.status !== "connected" || !!snapshot?.paused || !isSkippableStage(snapshot?.stage ?? "")}
                title="Écourter cette présentation"
              >
                Passer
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
        {view.lastRejection && <p className="w-full text-base text-[#f0b8a0] italic">{view.lastRejection.reason}</p>}
      </section>

      <div className="mx-auto mt-6 grid max-w-6xl gap-6 lg:grid-cols-[1fr_20rem]">
        {phase !== "lobby" && snapshot && (
          <Frame title="Coupe des Quatre Maisons" material="parchment" className="lg:col-span-2">
            <div className="flex flex-wrap justify-center gap-6" data-host-house-points>
              {HOUSE_IDS.filter((h) => players.some((p) => p.house === h)).map((h) => (
                <p key={h} className="text-xl">
                  <span className="font-semibold" style={{ color: HOUSES[h].primary }}>
                    {HOUSES[h].name}
                  </span>{" "}
                  <span className="font-serif text-2xl font-semibold">{snapshot.housePoints[h] ?? 0}</span>
                </p>
              ))}
            </div>
          </Frame>
        )}
        <Frame title="Registre des sorciers" material="parchment">
          <p className="smallcaps -mt-3 mb-3 text-center text-ink-soft">
            {players.length} sur {snapshot?.maxPlayers ?? 12} places
          </p>
          <PlayerRoster players={players} maxPlayers={snapshot?.maxPlayers ?? 12} onKick={phase === "lobby" ? kick : undefined} />
        </Frame>
        <Frame title="Invitation" material="parchment" className="text-center">
          {joinUrl && <QrCode value={joinUrl} className="mx-auto w-44" />}
          <p className="mt-3 text-lg">Sur chaque téléphone, ouvrir :</p>
          <p className="mt-1 font-mono text-sm break-all text-ink-soft">{joinUrl || "…"}</p>
          {local && addresses.length > 1 && (
            <label className="mt-3 block text-left text-base">
              <span className="smallcaps block text-sm text-ink-soft">Adresse de cet ordinateur sur le Wi-Fi</span>
              <select
                value={current}
                onChange={(e) => choose(e.target.value)}
                className="mt-1 w-full rounded-[2px] border border-ink/40 bg-[#efe2bf] px-2 py-1.5 font-mono text-sm text-ink"
                aria-label="Adresse réseau utilisée par le QR code"
              >
                {addresses.map((a) => (
                  <option key={a.address} value={a.address}>
                    {a.address} ({a.name || "réseau"}{a.likely ? "" : ", virtuelle"})
                  </option>
                ))}
              </select>
              <span className="mt-1 block text-sm leading-snug text-ink-soft italic">
                Si les téléphones n&apos;arrivent pas à ouvrir le lien, essaie une autre adresse : le QR code de la télé change aussitôt.
              </span>
            </label>
          )}
          {local && addresses.length === 0 && (
            <p className="mt-3 text-sm text-burgundy-700 italic">
              Adresse réseau introuvable : ouvre cette page avec l&apos;adresse Wi-Fi de l&apos;ordinateur plutôt que « localhost ».
            </p>
          )}
          <p className="mt-4 text-lg italic">ou saisir le code</p>
          <p className="font-serif text-5xl font-semibold tracking-[0.25em] text-burgundy-700">{roomCode}</p>
          <p className="mt-5 text-sm text-ink-soft italic">
            {MIN_PLAYERS} joueurs minimum, {RECOMMENDED_MIN_PLAYERS} ou plus conseillés pour le tournoi complet.
          </p>
        </Frame>
      </div>
    </main>
  );
}

const DUEL_STAGE_LABELS: Record<string, string> = {
  arena: "présentation de l'arène",
  roster: "présentation des duellistes",
  countdown: "compte à rebours",
  fight: "combat en cours",
  victory: "annonce du vainqueur",
  scores: "attribution des points",
};

function describeStage(stage: string): string {
  if (DUEL_STAGE_LABELS[stage]) return DUEL_STAGE_LABELS[stage];
  const house = stageHouse(stage);
  if (house) return `présentation de ${HOUSES[house].name}`;
  if (stage === "opening") return "ouverture";
  if (stage === "finale") return "réunion des maisons";
  if (stage === "done") return "terminée (épreuves à venir)";
  return "…";
}
