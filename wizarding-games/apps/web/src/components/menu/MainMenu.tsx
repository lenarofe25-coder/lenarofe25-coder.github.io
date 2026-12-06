"use client";

import { isRoomCode, normalizeRoomCode, ROOM_CODE_LENGTH } from "@wg/shared";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { HogwartsCrest } from "@/components/art/HouseCrest";
import { CastleCorridor } from "@/components/scene/CastleCorridor";
import { Button } from "@/components/ui/Button";
import { Corners } from "@/components/ui/Ornaments";
import { saveHostKey } from "@/lib/net/credentials";
import { createRoom, fetchRoomStatus } from "@/lib/net/endpoints";

/** Menu principal : un couloir du château ; on choisit si cet appareil est l'écran principal ou une manette. */
export function MainMenu() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const valid = isRoomCode(code);
  // « pad » : manette ; « screen » : autre écran d'une salle déjà ouverte (jeu à distance).
  const [mode, setMode] = useState<"choose" | "pad" | "screen">("choose");
  const [checking, setChecking] = useState(false);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [slow, setSlow] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Écran principal : la salle est créée tout de suite, et cet appareil en devient l'écran et l'hôte.
  const onMainScreen = async () => {
    setCreating(true);
    setCreateError(null);
    const timer = setTimeout(() => setSlow(true), 4000);
    try {
      const { roomCode, hostKey } = await createRoom();
      saveHostKey(roomCode, hostKey);
      router.push(`/display/${roomCode}`);
    } catch {
      setCreateError("Impossible de joindre le serveur de jeu. Réessaie dans un instant.");
      setCreating(false);
    } finally {
      clearTimeout(timer);
      setSlow(false);
    }
  };

  return (
    <main className="relative flex min-h-dvh flex-col items-center overflow-hidden bg-black px-5 py-8">
      <CastleCorridor />
      <motion.header
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1.4, ease: "easeOut" }}
        className="relative z-10 flex flex-col items-center text-center"
      >
        <HogwartsCrest motto={false} className="w-20 sm:w-24" />
        <h1 className="title text-gilded mt-2 text-5xl sm:text-8xl">The Wizarding Games</h1>
        <p className="title text-gilded mt-1 text-xl sm:text-4xl">Le Tournoi des Quatre Maisons</p>
      </motion.header>

      <motion.section
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1.2, delay: 0.5, ease: "easeOut" }}
        className="dark-wood gilded relative z-10 mt-auto w-full max-w-md rounded-[3px] px-7 pt-7 pb-6"
      >
        <Corners />
        {mode === "choose" ? (
          <>
            <p className="smallcaps text-center text-sm text-gold-400">Cet appareil sera…</p>
            <div className="mt-3 grid gap-3">
              <button type="button" onClick={onMainScreen} disabled={creating} className="brass flex flex-col items-center rounded-[3px] px-5 py-4 text-center transition hover:brightness-110 active:translate-y-px disabled:opacity-60" data-choice="screen">
                <span className="smallcaps text-2xl">{creating ? "Ouverture de la salle…" : "Écran principal"}</span>
                <span className="mt-1 text-base italic opacity-80">Ordinateur ou télé : affiche le jeu, le QR code, et lance la partie</span>
              </button>
              <button
                type="button"
                onClick={() => setMode("pad")}
                className="flex flex-col items-center rounded-[3px] border border-gold-500/70 bg-black/35 px-5 py-4 text-center text-gold-300 shadow-[inset_0_0_0_3px_rgb(0_0_0/0.45),inset_0_0_0_4px_rgb(201_164_92/0.35)] transition hover:bg-black/55 active:translate-y-px"
                data-choice="pad"
              >
                <span className="smallcaps text-2xl">Manette</span>
                <span className="mt-1 text-base text-ivory-200/80 italic">Téléphone : rejoins la salle et pilote ton sorcier</span>
              </button>
              <button
                type="button"
                onClick={() => setMode("screen")}
                className="flex flex-col items-center rounded-[3px] border border-gold-600/45 bg-black/25 px-5 py-3 text-center text-gold-300 transition hover:bg-black/50 active:translate-y-px"
                data-choice="other-screen"
              >
                <span className="smallcaps text-xl">Autre écran</span>
                <span className="mt-1 text-[15px] text-ivory-200/75 italic">Jouer à distance : affiche ici une partie déjà ouverte ailleurs, avec son QR code</span>
              </button>
            </div>
            {slow && <p className="mt-3 text-center text-base text-ivory-200/80 italic">Le serveur de jeu se réveille, cela peut prendre jusqu&apos;à une minute…</p>}
            {createError && <p className="mt-3 text-center text-base font-semibold text-[#f0b8a0]">{createError}</p>}
          </>
        ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!valid) return;
              if (mode === "pad") return router.push(`/join/${code}`);
              // Autre écran : on vérifie que la salle existe avant de l'afficher.
              setChecking(true);
              setCodeError(null);
              try {
                const status = await fetchRoomStatus(code);
                if (!status.exists) setCodeError("Aucune salle ouverte avec ce code.");
                else router.push(`/display/${code}`);
              } catch {
                setCodeError("Impossible de joindre le serveur de jeu. Réessaie dans un instant.");
              } finally {
                setChecking(false);
              }
            }}
          >
            <label htmlFor="code" className="smallcaps block text-center text-sm text-gold-400">
              {mode === "screen" ? "Code de la salle (affiché sur l'écran principal)" : "Code affiché sur l'écran principal"}
            </label>
            <div className="mt-2 flex gap-3">
              <input
                id="code"
                value={code}
                onChange={(e) => setCode(normalizeRoomCode(e.target.value).slice(0, ROOM_CODE_LENGTH))}
                inputMode="text"
                autoCapitalize="characters"
                autoComplete="off"
                autoFocus
                placeholder="ABCD"
                className="parchment min-h-12 w-full rounded-[2px] px-3 text-center font-serif text-3xl font-semibold tracking-[0.45em] text-ink placeholder:text-ink/25 focus:outline-2 focus:outline-gold-400"
              />
              <Button type="submit" disabled={!valid || checking}>
                {mode === "screen" ? "Afficher" : "Entrer"}
              </Button>
            </div>
            {codeError && <p className="mt-3 text-center text-base font-semibold text-[#f0b8a0]">{codeError}</p>}
            <p className="mt-3 text-center text-base text-ivory-200/75 italic">
              {mode === "screen"
                ? "Cet écran montrera la même partie en direct. Les joueurs d'ici scannent son QR code avec leur téléphone et jouent dans la même salle."
                : "Ou scanne le QR code de l'écran principal avec l'appareil photo."}
            </p>
            <button
              type="button"
              onClick={() => {
                setMode("choose");
                setCodeError(null);
              }} className="smallcaps mx-auto mt-3 block text-sm text-gold-300 underline underline-offset-4">
              Retour
            </button>
          </form>
        )}
      </motion.section>

      <p className="relative z-10 mt-6 max-w-xl text-center text-sm text-ivory-200/55 italic">
        Jeu de fans non officiel et non commercial, sans lien avec J.K. Rowling, Warner Bros. ou Wizarding World.
      </p>
    </main>
  );
}
