"use client";

import { GAME_INFO, HOUSE_IDS, HOUSES, isHouseId, isTournamentGame, stageHouse, startBlocker, type HouseId } from "@wg/shared";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { HouseCrest } from "@/components/art/HouseCrest";
import { houseAccent } from "@/components/art/color";
import { DuelScreen } from "@/components/duel/DuelScreen";
import { GameScreen } from "@/components/games/GameScreen";
import { NUMBER_WORDS, formatClock } from "@/components/games/common";
import { useCountdown } from "@/lib/net/useCountdown";
import { FinalCeremony } from "./FinalCeremony";
import { sfx } from "@/lib/audio/sfx";
import { HostActions } from "@/components/host/HostActions";
import { ConnectionBadge } from "@/components/ui/ConnectionBadge";
import type { TournamentConnection, TournamentSnapshot } from "@/lib/net/connection";
import { getHostKey } from "@/lib/net/credentials";
import { useJoinUrl } from "@/lib/net/useJoinUrl";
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
  // Sans clé d'hôte, ce navigateur devient un « autre écran » : il affiche la même partie, ailleurs,
  // pour que des joueurs à distance la suivent et la rejoignent avec leur téléphone.
  return <DisplayLobby roomCode={roomCode} hostKey={hostKey} />;
}

function DisplayLobby({ roomCode, hostKey }: { roomCode: string; hostKey: string | null }) {
  const viewer = hostKey === null;
  const { view, connection } = useTournament(roomCode, viewer ? "viewer" : "display", () => (hostKey ? { role: "display", hostKey } : { role: "viewer" }), { persistent: true });
  const { joinUrl } = useJoinUrl(roomCode);

  const snapshot = view.snapshot;
  const players = useMemo(() => snapshot?.players ?? [], [snapshot]);
  const counts = useMemo(() => {
    const c: Partial<Record<HouseId, number>> = {};
    for (const p of players) if (isHouseId(p.house)) c[p.house] = (c[p.house] ?? 0) + 1;
    return c;
  }, [players]);
  const inLobby = !snapshot || snapshot.phase === "lobby";
  const inHall = snapshot?.phase === "hall";
  const playing = snapshot?.phase === "playing";
  const ready = players.filter((p) => p.ready).length;
  const blocker = startBlocker(players);

  // Son : les navigateurs exigent un geste. On essaie tout de suite (le clic sur « Écran principal »
  // compte souvent), puis au premier clic ou à la première touche n'importe où sur cet écran.
  useEffect(() => {
    void sfx.unlock();
    const onGesture = (e: Event) => {
      // Le bouton du son gère lui-même son clic (sinon il couperait aussitôt le son qu'on vient d'activer).
      if (e.target instanceof Element && e.target.closest("[data-sound]")) return;
      void sfx.unlock().then(() => {
        if (sfx.running) {
          window.removeEventListener("pointerdown", onGesture, true);
          window.removeEventListener("keydown", onGesture, true);
        }
      });
    };
    window.addEventListener("pointerdown", onGesture, true);
    window.addEventListener("keydown", onGesture, true);
    return () => {
      window.removeEventListener("pointerdown", onGesture, true);
      window.removeEventListener("keydown", onGesture, true);
    };
  }, []);
  // Ambiance : la Grande Salle hors épreuve, la nappe de combat pendant une épreuve.
  const ambience = !snapshot ? null : playing ? "battle" : "hall";
  useEffect(() => {
    sfx.setAmbience(ambience);
  }, [ambience]);
  useEffect(() => () => sfx.setAmbience(null), []);
  // Arrivées dans la Grande Salle et changements d'étape de la cérémonie d'ouverture.
  const playerCount = players.length;
  const lastCount = useRef(playerCount);
  useEffect(() => {
    if (playerCount > lastCount.current) sfx.join();
    lastCount.current = playerCount;
  }, [playerCount]);
  const introStage = snapshot?.phase === "intro" ? snapshot.stage : "";
  useEffect(() => {
    if (introStage === "finale") sfx.victory();
    else if (introStage) sfx.chime();
  }, [introStage]);
  const cheers = snapshot ? Object.values(snapshot.houseCheers).reduce((a, b) => a + b, 0) : 0;
  const lastCheers = useRef(cheers);
  useEffect(() => {
    if (cheers > lastCheers.current) sfx.cheer();
    lastCheers.current = cheers;
  }, [cheers]);

  return (
    <Stage>
      {playing && snapshot ? (
        snapshot.game === "duel" ? <DuelScreen snapshot={snapshot} connection={connection} /> : <GameScreen snapshot={snapshot} connection={connection} />
      ) : snapshot?.phase === "final" ? (
        <FinalCeremony snapshot={snapshot} connection={connection} />
      ) : (
        <>
          <GreatHall counts={counts} highlight={snapshot ? stageHouse(snapshot.stage) : null} />
          <HallWizards players={players} connection={connection} dimmed={!inLobby && !inHall} />
        </>
      )}
      {inHall && snapshot && <HouseCupBoard housePoints={snapshot.housePoints} players={players} />}
      {inHall && snapshot && <NextGameCard snapshot={snapshot} connection={connection} />}

      {inLobby && (
        <>
          <div className="absolute top-[24px] left-[30px]" style={{ zIndex: 3000 }}>
            <p className="smallcaps text-[20px] text-gold-400 drop-shadow-[0_2px_3px_#000]">The Wizarding Games</p>
            <h1 className="title text-gilded text-[54px] leading-[1.02] drop-shadow-[0_4px_8px_rgb(0_0_0/0.9)]">
              Le Tournoi
              <br />
              des Quatre Maisons
            </h1>
            <p className="mt-3 max-w-[500px] border-y border-gold-600/60 bg-black/55 px-3 py-1.5 text-[23px] text-ivory-50 italic">
              {players.length === 0
                ? "La Grande Salle attend ses premiers sorciers…"
                : blocker
                  ? `${ready} / ${players.length} prêts · ${blocker}`
                  : viewer
                    ? "Tout le monde est prêt ! L'écran principal va lancer le tournoi."
                    : "Tout le monde est prêt ! Lance le tournoi en bas."}
            </p>
          </div>
          <InvitationPanel roomCode={roomCode} joinUrl={joinUrl} players={players.length} maxPlayers={snapshot?.maxPlayers ?? 12} />
        </>
      )}
      {snapshot && snapshot.phase === "intro" && <CeremonyOverlay snapshot={snapshot} connection={connection} />}
      {inLobby && <EventFeed players={players} />}

      <div className="absolute bottom-[16px] left-[20px] flex items-center gap-4" style={{ zIndex: 5000 }}>
        <span className="opacity-80">
          <ConnectionBadge status={view.status} />
        </span>
        <SoundToggle />
        {viewer ? (
          <span className="smallcaps text-[15px] text-ivory-200/70" data-viewer-screen>
            Autre écran · salle {roomCode} · la partie est pilotée par l&apos;écran principal
          </span>
        ) : (
          <ScreenHostBar roomCode={roomCode} snapshot={snapshot} connection={connection} connected={view.status === "connected"} />
        )}
      </div>
      {view.status !== "connected" && view.message && (
        <div className="parchment absolute inset-x-0 bottom-0 p-4 text-center text-[26px] text-burgundy-700" style={{ zIndex: 5000 }}>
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

/**
 * Commandes de l'hôte sur l'écran principal : on peut tout piloter depuis cet ordinateur, sans page
 * hôte séparée. Discrètes pendant les épreuves (elles s'éclairent au survol de la souris).
 */
function ScreenHostBar({ roomCode, snapshot, connection, connected }: { roomCode: string; snapshot: TournamentSnapshot | null; connection: TournamentConnection | null; connected: boolean }) {
  const quiet = snapshot?.phase === "playing" || snapshot?.phase === "intro";
  return (
    <div className={`flex items-center gap-3 transition-opacity ${quiet ? "opacity-35 hover:opacity-100 focus-within:opacity-100" : ""}`} data-screen-host>
      <HostActions connection={connection} snapshot={snapshot} connected={connected} size="sm" />
      <a
        href={`/host?room=${roomCode}`}
        target="wg-host"
        className="smallcaps px-1 text-[15px] text-ivory-200/70 underline decoration-gold-500/40 underline-offset-4"
        title="Liste des joueurs, exclusion, adresse du QR code"
      >
        Panneau de l&apos;hôte
      </a>
    </div>
  );
}

/** Le son ne peut démarrer qu'après un geste sur cet écran (règle des navigateurs). */
function SoundToggle() {
  const state = useSyncExternalStore(
    sfx.subscribe,
    () => (sfx.running ? (sfx.muted ? "muted" : "on") : "off"),
    () => "off",
  );
  const label = state === "off" ? "Activer le son" : state === "on" ? "Couper le son" : "Remettre le son";
  return (
    <button
      type="button"
      onClick={() => (state === "off" ? void sfx.unlock() : sfx.setMuted(state === "on"))}
      className={`smallcaps rounded-[2px] border px-3 py-1 text-[17px] ${state === "off" ? "border-gold-400 bg-black/70 text-gold-300" : "border-gold-600/40 bg-black/40 text-ivory-200/80"}`}
      data-sound={state}
    >
      {state === "off" ? "♪ " : ""}
      {label}
    </button>
  );
}

/** Grande Salle entre deux épreuves : la Coupe des Quatre Maisons et le meilleur sorcier. */
function HouseCupBoard({ housePoints, players }: { housePoints: Record<string, number>; players: { nickname: string; score: number; house: string }[] }) {
  const houses = HOUSE_IDS.filter((h) => players.some((p) => p.house === h)).sort((a, b) => (housePoints[b] ?? 0) - (housePoints[a] ?? 0));
  const best = [...players].sort((a, b) => b.score - a.score).slice(0, 3);
  return (
    <div className="absolute top-[24px] left-[30px] w-[470px]" style={{ zIndex: 3000 }} data-house-cup>
      <p className="smallcaps text-[20px] text-gold-400 drop-shadow-[0_2px_3px_#000]">Entre deux épreuves</p>
      <h1 className="title text-gilded text-[50px] leading-[1.02] drop-shadow-[0_4px_8px_rgb(0_0_0/0.9)]">Coupe des Quatre Maisons</h1>
      <div className="mt-3 flex flex-col gap-2">
        {houses.map((h, i) => (
          <div key={h} className="dark-wood flex items-center gap-3 rounded-[2px] border border-gold-600/50 px-3 py-1.5 shadow-[0_4px_10px_rgb(0_0_0/0.7)]">
            <span className="w-6 font-serif text-[24px] font-semibold text-gold-300">{i + 1}</span>
            <HouseCrest house={h} showName={false} className="w-[38px]" />
            <span className="title flex-1 text-[28px]" style={{ color: houseAccent(h) }}>
              {HOUSES[h].name}
            </span>
            <span className="font-serif text-[32px] font-semibold text-ivory-50">{housePoints[h] ?? 0}</span>
          </div>
        ))}
      </div>
      <p className="mt-3 border-y border-gold-600/60 bg-black/55 px-3 py-1.5 text-[21px] text-ivory-50 italic">
        Meilleurs sorciers : {best.map((p) => `${p.nickname} (${p.score})`).join(" · ")}
      </p>
    </div>
  );
}

/** Halte entre deux épreuves : la suivante démarre seule à la fin du compte à rebours. */
function NextGameCard({ snapshot, connection }: { snapshot: TournamentSnapshot; connection: TournamentConnection | null }) {
  const remaining = useCountdown(connection, snapshot.phaseEndsAt, snapshot.paused, snapshot.pausedRemainingMs, 250);
  if (!isTournamentGame(snapshot.nextGame)) return null;
  const info = GAME_INFO[snapshot.nextGame];
  return (
    <div className="dark-wood gilded absolute top-[24px] right-[30px] w-[440px] rounded-[3px] px-5 py-4 text-center shadow-[0_10px_24px_rgb(0_0_0/0.7)]" style={{ zIndex: 3000 }} data-next-game={snapshot.nextGame}>
      <p className="smallcaps text-[20px] text-gold-400">{NUMBER_WORDS[info.number]} épreuve</p>
      <p className="title text-gilded text-[40px] leading-tight">{info.title}</p>
      <p className="text-[21px] text-ivory-200 italic">{info.place}</p>
      <p className="mt-2 font-serif text-[46px] font-semibold text-ivory-50 tabular-nums" data-interlude-clock>
        {snapshot.paused ? "En pause" : formatClock(remaining)}
      </p>
      <p className="text-[18px] text-ivory-200/80 italic">Promenez-vous dans la Grande Salle en attendant…</p>
    </div>
  );
}
