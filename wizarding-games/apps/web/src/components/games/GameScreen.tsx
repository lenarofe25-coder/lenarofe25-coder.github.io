"use client";

import { useEffect } from "react";
import { sfx } from "@/lib/audio/sfx";
import type { TournamentConnection, TournamentSnapshot } from "@/lib/net/connection";
import { useCountdown } from "@/lib/net/useCountdown";
import { GameChrome } from "./common";
import { HousesScene } from "./HousesScene";
import { MazeScene } from "./MazeScene";
import { PotionsScene } from "./PotionsScene";
import { SnitchScene } from "./SnitchScene";

const TEXT: Record<string, { go: string; countdown: string; pause: string }> = {
  snitch: { go: "Envolez-vous !", countdown: "Balais prêts…", pause: "Les balais restent suspendus dans les airs…" },
  potions: { go: "À vos chaudrons !", countdown: "Allumez les feux…", pause: "Les chaudrons mijotent en silence…" },
  maze: { go: "Entrez !", countdown: "Les haies frémissent…", pause: "La forêt retient son souffle…" },
  houses: { go: "Bataille !", countdown: "Baguettes en garde…", pause: "La bataille est suspendue…" },
};

/** Épreuves 2 à 5 sur le grand écran. Tout ce qui s'y passe est dicté par le serveur. */
export function GameScreen({ snapshot, connection }: { snapshot: TournamentSnapshot; connection: TournamentConnection | null }) {
  const remaining = useCountdown(connection, snapshot.phaseEndsAt, snapshot.paused, snapshot.pausedRemainingMs, 100);
  useEffect(() => {
    sfx.setAmbience(true);
    return () => sfx.setAmbience(false);
  }, []);
  useEffect(() => {
    if (snapshot.stage === "intro") sfx.chime();
  }, [snapshot.stage]);
  const text = TEXT[snapshot.game] ?? TEXT.snitch!;
  const props = { snapshot, connection, remaining };
  return (
    <div className="absolute inset-0" data-game={snapshot.game} data-game-stage={snapshot.stage}>
      {snapshot.game === "snitch" && <SnitchScene {...props} />}
      {snapshot.game === "potions" && <PotionsScene {...props} />}
      {snapshot.game === "maze" && <MazeScene {...props} />}
      {snapshot.game === "houses" && <HousesScene {...props} />}
      <GameChrome snapshot={snapshot} remaining={remaining} goText={text.go} countdownLabel={text.countdown} pauseText={text.pause} />
    </div>
  );
}
