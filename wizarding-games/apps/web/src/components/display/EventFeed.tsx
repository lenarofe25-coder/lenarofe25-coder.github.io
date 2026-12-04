"use client";

import { houseAccent } from "@/components/art/color";
import { CHARACTERS_BY_ID, CUSTOM_CHARACTER_ID, HOUSES, isHouseId, type HouseId, type PlayerView } from "@wg/shared";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";

interface FeedItem {
  id: number;
  text: string;
  color: string;
}

/** Annonces de la Grande Salle, déduites des changements d'état diffusés par le serveur. */
export function EventFeed({ players }: { players: PlayerView[] }) {
  const previous = useRef<Map<string, PlayerView> | null>(null);
  const counter = useRef(0);
  const [items, setItems] = useState<FeedItem[]>([]);

  useEffect(() => {
    const before = previous.current;
    const now = new Map(players.map((p) => [p.id, p]));
    previous.current = now;
    if (!before) return;
    const fresh: FeedItem[] = [];
    const push = (text: string, color = "#e2c06d") => fresh.push({ id: ++counter.current, text, color });
    for (const p of players) {
      const old = before.get(p.id);
      const house = isHouseId(p.house) ? HOUSES[p.house] : null;
      if (!old) {
        push(`${p.nickname} entre dans la Grande Salle`);
        continue;
      }
      if (p.character !== old.character && p.character) {
        const c = CHARACTERS_BY_ID.get(p.character);
        push(c ? `${p.nickname} incarne ${c.name}` : p.character === CUSTOM_CHARACTER_ID ? `${p.nickname} crée son propre sorcier` : "");
      }
      if (house && p.house !== old.house) push(p.sortedByHat ? `Le Choixpeau envoie ${p.nickname} à ${house.name} !` : `${p.nickname} rejoint ${house.name}`, houseAccent(p.house as HouseId));
      if (p.ready && !old.ready) push(`${p.nickname} est prêt pour le tournoi`, house ? houseAccent(p.house as HouseId) : undefined);
      if (!p.connected && old.connected) push(`${p.nickname} a perdu la connexion`, "#fca5a5");
      if (p.connected && !old.connected) push(`${p.nickname} est de retour`);
    }
    for (const [id, old] of before) if (!now.has(id)) push(`${old.nickname} a quitté la salle`, "#fca5a5");
    const valid = fresh.filter((f) => f.text);
    if (valid.length) setItems((list) => [...list, ...valid].slice(-4));
  }, [players]);

  useEffect(() => {
    if (!items.length) return;
    const t = setTimeout(() => setItems((list) => list.slice(1)), 5000);
    return () => clearTimeout(t);
  }, [items]);

  return (
    <div className="absolute top-[200px] left-[30px] flex w-[500px] flex-col gap-2" style={{ zIndex: 3000 }} aria-live="polite">
      <AnimatePresence initial={false}>
        {items.map((item) => (
          <motion.p
            key={item.id}
            layout
            initial={{ opacity: 0, x: -40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0 }}
            className="rounded-md border-l-4 bg-night-950/85 px-4 py-1.5 font-fell text-[20px] text-ivory-50 italic shadow-lg"
            style={{ borderColor: item.color }}
          >
            {item.text}
          </motion.p>
        ))}
      </AnimatePresence>
    </div>
  );
}
