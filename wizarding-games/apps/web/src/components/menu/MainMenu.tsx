"use client";

import { isRoomCode, normalizeRoomCode, ROOM_CODE_LENGTH } from "@wg/shared";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { HogwartsCrest } from "@/components/art/HouseCrest";
import { CastleCorridor } from "@/components/scene/CastleCorridor";
import { Button } from "@/components/ui/Button";
import { Corners, Divider } from "@/components/ui/Ornaments";

/** Menu principal : un couloir du château, la lumière de la Grande Salle au fond. */
export function MainMenu() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const valid = isRoomCode(code);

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
        <p className="smallcaps text-center text-sm text-gold-400">Sur l&apos;ordinateur relié à la télévision</p>
        <Button className="mt-2 w-full" onClick={() => router.push("/host")}>
          Organiser un tournoi
        </Button>

        <Divider className="my-5" />

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (valid) router.push(`/join/${code}`);
          }}
        >
          <label htmlFor="code" className="smallcaps block text-center text-sm text-gold-400">
            Rejoindre avec le code affiché à l&apos;écran
          </label>
          <div className="mt-2 flex gap-3">
            <input
              id="code"
              value={code}
              onChange={(e) => setCode(normalizeRoomCode(e.target.value).slice(0, ROOM_CODE_LENGTH))}
              inputMode="text"
              autoCapitalize="characters"
              autoComplete="off"
              placeholder="ABCD"
              className="parchment min-h-12 w-full rounded-[2px] px-3 text-center font-serif text-3xl font-semibold tracking-[0.45em] text-ink placeholder:text-ink/25 focus:outline-2 focus:outline-gold-400"
            />
            <Button type="submit" variant="ghost" disabled={!valid}>
              Entrer
            </Button>
          </div>
        </form>
      </motion.section>

      <p className="relative z-10 mt-6 max-w-xl text-center text-sm text-ivory-200/55 italic">
        Jeu de fans non officiel et non commercial, sans lien avec J.K. Rowling, Warner Bros. ou Wizarding World.
      </p>
    </main>
  );
}
