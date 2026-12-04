"use client";

import { isRoomCode, normalizeRoomCode, ROOM_CODE_LENGTH } from "@wg/shared";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { HogwartsCrest } from "@/components/art/HouseCrest";
import { HouseBanners } from "@/components/lobby/HouseBanners";
import { EnchantedCeiling } from "@/components/scene/EnchantedCeiling";
import { Button } from "@/components/ui/Button";
import { FloatingCandles } from "@/components/ui/FloatingCandles";

export function MainMenu() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const valid = isRoomCode(code);

  return (
    <main className="castle-sky relative flex min-h-dvh flex-col items-center justify-center overflow-hidden px-6 py-12">
      <EnchantedCeiling stars={160} />
      <FloatingCandles />
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 flex flex-col items-center text-center"
      >
        <HogwartsCrest className="mb-4 w-32 drop-shadow-[0_0_30px_rgb(243_220_154/0.35)] sm:w-40" />
        <p className="font-display text-xs tracking-[0.5em] text-gold-400/80 uppercase">Poudlard présente</p>
        <h1 className="text-gilded mt-3 font-deco text-5xl tracking-wide sm:text-7xl">The Wizarding Games</h1>
        <p className="mt-3 font-fell text-xl text-ivory-200 italic sm:text-2xl">Le Tournoi des Quatre Maisons</p>

        <div className="my-10">
          <HouseBanners />
        </div>

        <div className="flex w-full max-w-md flex-col gap-6">
          <Button className="w-full text-base" onClick={() => router.push("/host")}>
            Organiser un tournoi
          </Button>

          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (valid) router.push(`/join/${code}`);
            }}
          >
            <label htmlFor="code" className="font-display text-xs tracking-[0.3em] text-ivory-200/80 uppercase">
              Rejoindre avec un code
            </label>
            <div className="flex gap-3">
              <input
                id="code"
                value={code}
                onChange={(e) => setCode(normalizeRoomCode(e.target.value).slice(0, ROOM_CODE_LENGTH))}
                inputMode="text"
                autoCapitalize="characters"
                autoComplete="off"
                placeholder="ABCD"
                className="min-h-12 w-full rounded-md border border-gold-400/40 bg-night-950/70 px-4 text-center font-display text-2xl tracking-[0.4em] text-gold-300 placeholder:text-white/15 focus:border-gold-400 focus:outline-none"
              />
              <Button type="submit" variant="ghost" disabled={!valid}>
                Entrer
              </Button>
            </div>
          </form>
        </div>
      </motion.div>
      <p className="relative z-10 mt-12 max-w-xl text-center text-sm text-ivory-200/40">
        Jeu de fans non officiel et non commercial, sans lien avec J.K. Rowling, Warner Bros. ou Wizarding World.
      </p>
    </main>
  );
}
