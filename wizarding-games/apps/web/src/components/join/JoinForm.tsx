"use client";

import { checkNickname, isRoomCode, NICKNAME_MAX, type RoomStatusResponse } from "@wg/shared";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Frame } from "@/components/ui/Frame";
import { discardConnection } from "@/lib/net/connection";
import { getPlayerKey, newPlayerKey, savePlayerKey } from "@/lib/net/credentials";
import { fetchRoomStatus } from "@/lib/net/endpoints";
import { describeJoinError } from "@/lib/net/errors";
import { useTournament } from "@/lib/net/useTournament";

/** Entrée d'un joueur : vérification de la salle, choix du pseudo, puis passage à la manette. */
export function JoinForm({ roomCode }: { roomCode: string }) {
  const router = useRouter();
  const [status, setStatus] = useState<RoomStatusResponse | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [nickname, setNickname] = useState("");
  const [submitted, setSubmitted] = useState<{ nickname: string; playerKey: string } | null>(null);
  const keyRef = useRef<string | null>(null);

  // Un téléphone qui a déjà son jeton pour cette salle reprend directement sa manette.
  useEffect(() => {
    if (!isRoomCode(roomCode)) return;
    if (getPlayerKey(roomCode)) {
      router.replace(`/controller/${roomCode}`);
      return;
    }
    fetchRoomStatus(roomCode)
      .then(setStatus)
      .catch((e) => setStatusError(describeJoinError(e).message));
  }, [roomCode, router]);

  const { view } = useTournament(
    roomCode,
    "player",
    submitted ? () => ({ role: "player", playerKey: submitted.playerKey, nickname: submitted.nickname }) : null,
  );

  useEffect(() => {
    if (!submitted) return;
    if (view.status === "connected" && view.playerId) {
      savePlayerKey(roomCode, submitted.playerKey);
      router.replace(`/controller/${roomCode}`);
    } else if (view.status === "error" || view.status === "closed") {
      discardConnection(`player:${roomCode}`);
    }
  }, [view.status, view.playerId, submitted, roomCode, router]);

  const joinError = submitted && (view.status === "error" || view.status === "closed") ? view.message : null;
  const check = checkNickname(nickname);
  const busy = submitted !== null && !joinError;

  const submit = () => {
    if (!check.ok) return;
    keyRef.current ??= newPlayerKey();
    setSubmitted({ nickname: check.value, playerKey: keyRef.current });
  };

  let blocker: string | null = null;
  if (!isRoomCode(roomCode)) blocker = "Ce code de salle n'est pas valide.";
  else if (statusError) blocker = statusError;
  else if (status && !status.exists) blocker = "Salle introuvable. Vérifie le code affiché sur l'écran.";
  else if (status && !status.acceptingNewPlayers) {
    blocker = status.phase === "lobby" ? "La salle est complète (12 joueurs)." : "Le tournoi a déjà commencé.";
  }

  return (
    <main className="castle-sky controller-surface flex min-h-dvh flex-col items-center justify-center p-5">
      <p className="font-display text-xs tracking-[0.4em] text-gold-400/80 uppercase">The Wizarding Games</p>
      <h1 className="text-gilded mt-1 mb-6 font-display text-3xl font-bold">Salle {roomCode}</h1>

      <Frame className="w-full max-w-sm">
        {blocker ? (
          <div className="text-center">
            <p className="text-lg text-ivory-200">{blocker}</p>
            <Button variant="ghost" className="mt-6 w-full" onClick={() => router.push("/")}>
              Retour au menu
            </Button>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
            className="flex flex-col gap-4"
          >
            <label htmlFor="nickname" className="font-display text-xs tracking-[0.3em] text-ivory-200/80 uppercase">
              Ton nom de sorcier
            </label>
            <input
              id="nickname"
              value={nickname}
              maxLength={NICKNAME_MAX * 2}
              onChange={(e) => setNickname(e.target.value)}
              autoComplete="nickname"
              enterKeyHint="go"
              disabled={busy}
              placeholder="Ex. Luna"
              className="min-h-14 rounded-md border border-gold-400/40 bg-night-950/70 px-4 text-2xl text-ivory-50 placeholder:text-white/20 focus:border-gold-400 focus:outline-none"
            />
            <p className="min-h-6 text-sm text-ivory-200/60">{nickname && !check.ok ? check.reason : " "}</p>
            <Button type="submit" disabled={!check.ok || busy} className="min-h-14 w-full text-base">
              {busy ? "Entrée dans la salle…" : "Entrer dans Poudlard"}
            </Button>
            {joinError && (
              <p className="text-center text-red-300" role="alert">
                {joinError}
              </p>
            )}
          </form>
        )}
      </Frame>
    </main>
  );
}
