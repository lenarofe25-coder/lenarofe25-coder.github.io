"use client";

import { ClientMessage, GAME_INFO, isSkippableStage, isTournamentGame, startBlocker } from "@wg/shared";
import { Button } from "@/components/ui/Button";
import type { TournamentConnection, TournamentSnapshot } from "@/lib/net/connection";

/**
 * Commandes du maître du jeu, selon le moment du tournoi : lancer, mettre en pause, écourter une
 * présentation, arrêter, relancer une épreuve depuis la Grande Salle ou terminer.
 * Utilisées par la page hôte et par l'écran principal (qui détient lui aussi la clé d'hôte).
 */
export function HostActions({
  connection,
  snapshot,
  connected,
  size = "md",
}: {
  connection: TournamentConnection | null;
  snapshot: TournamentSnapshot | null;
  connected: boolean;
  size?: "md" | "sm";
}) {
  const phase = snapshot?.phase ?? "lobby";
  const blocker = startBlocker(snapshot?.players ?? []);
  const cls = size === "sm" ? "min-h-10 px-4 text-[17px]" : "";

  if (phase === "lobby") {
    return (
      <Button className={cls} onClick={() => connection?.send(ClientMessage.START)} disabled={blocker !== null || !connected} title={blocker ?? undefined}>
        Lancer le tournoi
      </Button>
    );
  }
  if (phase === "hall") {
    return (
      <>
        <Button className={cls} onClick={() => connection?.send(ClientMessage.PLAY)} disabled={!connected || !isTournamentGame(snapshot?.nextGame)}>
          {isTournamentGame(snapshot?.nextGame) ? `Lancer ${GAME_INFO[snapshot.nextGame].title.replace(/^(Le|La) /, (m) => (m === "Le " ? "le " : "la "))} maintenant` : "Épreuve suivante"}
        </Button>
        <Button className={cls} variant="ghost" onClick={() => connection?.send(ClientMessage.PAUSE, { paused: !snapshot?.paused })} disabled={!connected}>
          {snapshot?.paused ? "Reprendre" : "Pause"}
        </Button>
        <Button
          className={cls}
          variant="danger"
          onClick={() => {
            if (window.confirm("Terminer le tournoi ? Tout le monde revient au salon, les inscriptions rouvrent.")) connection?.send(ClientMessage.END);
          }}
          disabled={!connected}
        >
          Terminer le tournoi
        </Button>
      </>
    );
  }
  if (phase === "final") {
    return (
      <>
        {snapshot?.stage !== "end" && (
          <Button className={cls} variant="ghost" onClick={() => connection?.send(ClientMessage.SKIP)} disabled={!connected || !!snapshot?.paused} title="Passer à la suite de la cérémonie">
            Passer
          </Button>
        )}
        <Button className={cls} onClick={() => connection?.send(ClientMessage.START)} disabled={!connected}>
          Nouveau tournoi
        </Button>
        <Button className={cls} variant="ghost" onClick={() => connection?.send(ClientMessage.END)} disabled={!connected}>
          Retour au salon
        </Button>
      </>
    );
  }
  return (
    <>
      <Button className={cls} variant="ghost" onClick={() => connection?.send(ClientMessage.PAUSE, { paused: !snapshot?.paused })} disabled={!connected}>
        {snapshot?.paused ? "Reprendre" : "Pause"}
      </Button>
      <Button
        className={cls}
        variant="ghost"
        onClick={() => connection?.send(ClientMessage.SKIP)}
        disabled={!connected || !!snapshot?.paused || !isSkippableStage(snapshot?.stage ?? "")}
        title="Écourter cette présentation"
      >
        Passer
      </Button>
      <Button
        className={cls}
        variant="danger"
        onClick={() => {
          if (window.confirm("Arrêter le tournoi et ramener tout le monde dans la Grande Salle ?")) connection?.send(ClientMessage.END);
        }}
        disabled={!connected}
      >
        Arrêter le tournoi
      </Button>
    </>
  );
}
