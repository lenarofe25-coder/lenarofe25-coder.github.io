"use client";

import { checkNickname, isRoomCode, NICKNAME_MAX, type RoomStatusResponse } from "@wg/shared";
import { AnimatePresence, motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { HogwartsCrest } from "@/components/art/HouseCrest";
import { Corners, Divider } from "@/components/ui/Ornaments";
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
  const [opened, setOpened] = useState(false);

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
    <main className="castle-sky controller-surface flex min-h-dvh flex-col items-center justify-center overflow-hidden p-5">
      <AnimatePresence mode="wait">
        {!opened && !blocker ? (
          <motion.button
            key="envelope"
            type="button"
            onClick={() => setOpened(true)}
            initial={{ y: -260, rotate: -14, opacity: 0 }}
            animate={{ y: 0, rotate: -3, opacity: 1 }}
            exit={{ y: 40, opacity: 0, scale: 0.9 }}
            transition={{ type: "spring", stiffness: 70, damping: 12 }}
            className="parchment relative flex aspect-[3/2] w-full max-w-sm flex-col items-center justify-center rounded-[2px] p-6 text-ink shadow-[0_20px_50px_rgb(0_0_0/0.7)]"
            aria-label="Ouvrir ta lettre de Poudlard"
          >
            <span className="absolute inset-x-0 top-0 h-1/2 [clip-path:polygon(0_0,100%_0,50%_100%)] bg-[#d9c79c]" aria-hidden />
            <span className="wax-seal relative z-10 flex size-20 items-center justify-center rounded-full">
              <span className="title text-4xl text-[#f3d9b8]">P</span>
            </span>
            <span className="relative z-10 mt-4 text-lg italic">Salle {roomCode}, Grande Salle, Poudlard</span>
            <span className="smallcaps relative z-10 mt-1 text-sm text-ink-soft">Touche le sceau pour ouvrir</span>
          </motion.button>
        ) : (
          <motion.div
            key="letter"
            initial={{ y: 60, opacity: 0, rotateX: 50 }}
            animate={{ y: 0, opacity: 1, rotateX: 0 }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            className="parchment relative w-full max-w-sm rounded-[2px] px-7 py-8 text-ink shadow-[0_20px_50px_rgb(0_0_0/0.7)]"
          >
            <span className="pointer-events-none absolute inset-2.5 border border-ink/35" aria-hidden />
            <Corners color="#5b3d1f" size="size-9" inset="1" />
            <div className="flex flex-col items-center text-center">
              <HogwartsCrest motto={false} className="w-20" />
              <p className="title mt-2 text-3xl leading-tight">Collège Poudlard</p>
              <p className="smallcaps text-sm text-ink-soft">école de sorcellerie</p>
              <Divider color="#5b3d1f" className="mt-3 w-40" />
            </div>
            {blocker ? (
              <div className="mt-6 text-center">
                <p className="text-xl">{blocker}</p>
                <Button variant="ghost" className="mt-6 w-full !border-ink/40 !text-ink" onClick={() => router.push("/")}>
                  Retour au menu
                </Button>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submit();
                }}
                className="mt-5 flex flex-col gap-3"
              >
                <p className="text-lg leading-snug">
                  Nous avons le plaisir de vous informer que vous avez été admis(e) au <em>Tournoi des Quatre Maisons</em>, salle{" "}
                  <strong className="tracking-widest">{roomCode}</strong>.
                </p>
                <label htmlFor="nickname" className="mt-2 text-lg italic">
                  Veuillez signer de votre nom de sorcier :
                </label>
                <input
                  id="nickname"
                  value={nickname}
                  maxLength={NICKNAME_MAX * 2}
                  onChange={(e) => setNickname(e.target.value)}
                  autoComplete="nickname"
                  enterKeyHint="go"
                  disabled={busy}
                  placeholder="Ton pseudo"
                  className="min-h-14 border-b-2 border-ink/50 bg-transparent px-1 text-3xl text-ink italic placeholder:text-ink/30 focus:border-burgundy-700 focus:outline-none"
                />
                <p className="min-h-5 text-sm text-burgundy-700">{nickname && !check.ok ? check.reason : " "}</p>
                <button
                  type="submit"
                  disabled={!check.ok || busy}
                  className="group mx-auto flex min-h-14 items-center gap-3 text-ink transition active:scale-95 disabled:opacity-40"
                >
                  <span className="wax-seal flex size-14 shrink-0 items-center justify-center rounded-full transition group-hover:rotate-6" aria-hidden>
                    <span className="title text-2xl text-[#f3d9b8]">P</span>
                  </span>
                  <span className="smallcaps text-xl text-burgundy-700">{busy ? "Le hibou s'envole…" : "Entrer à Poudlard"}</span>
                </button>
                {joinError && (
                  <p className="text-center font-bold text-burgundy-700" role="alert">
                    {joinError}
                  </p>
                )}
                <p className="mt-2 text-right text-base italic">Minerva McGonagall<span className="block text-sm text-ink-soft">directrice adjointe</span></p>
              </form>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
