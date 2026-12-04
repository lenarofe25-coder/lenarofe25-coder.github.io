"use client";

import { CHARACTERS_BY_ID, CUSTOM_CHARACTER_ID, HOUSES, isHouseId, type PlayerView } from "@wg/shared";
import { AnimatePresence, motion } from "framer-motion";
import { Avatar, avatarFromPlayer } from "@/components/art/Avatar";

function RosterAvatar({ player }: { player: PlayerView }) {
  const { characterName, ...art } = avatarFromPlayer(player);
  return <Avatar {...art} framing="face" className="size-full" title={characterName || player.nickname} />;
}

export function PlayerRoster({
  players,
  maxPlayers,
  onKick,
  highlightId,
}: {
  players: PlayerView[];
  maxPlayers: number;
  onKick?: (player: PlayerView) => void;
  highlightId?: string | null;
}) {
  const empty = Math.max(0, maxPlayers - players.length);
  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <AnimatePresence initial={false}>
        {players.map((p) => {
          const house = isHouseId(p.house) ? HOUSES[p.house] : null;
          return (
            <motion.li
              key={p.id}
              layout
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className={`flex items-center gap-3 rounded-lg border bg-night-950/90 px-4 py-3 ${
                p.id === highlightId ? "border-gold-400" : "border-white/10"
              } ${p.connected ? "" : "opacity-50"}`}
            >
              <span
                className="size-12 shrink-0 overflow-hidden rounded-full bg-night-800"
                style={{ boxShadow: `0 0 0 2px ${house ? house.secondary : "rgb(226 192 109 / 0.4)"}` }}
              >
                <RosterAvatar player={p} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xl font-semibold text-ivory-50">{p.nickname}</span>
                <span className="block truncate text-sm text-ivory-200/70">
                  {CHARACTERS_BY_ID.get(p.character)?.name ?? (p.character === CUSTOM_CHARACTER_ID ? "Sorcier personnalisé" : "Création du sorcier…")}
                  {house && ` · ${house.name}`}
                  {!p.connected && " · déconnecté"}
                </span>
              </span>
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 font-display text-[0.65rem] tracking-wider uppercase ${
                  p.ready ? "bg-emerald-700 text-emerald-100" : "border border-ivory-200/20 text-ivory-200/60"
                }`}
              >
                {p.ready ? "Prêt" : "En cours"}
              </span>
              {onKick && (
                <button
                  type="button"
                  onClick={() => onKick(p)}
                  className="rounded border border-red-400/40 px-2 py-1 text-xs text-red-200 hover:bg-red-500/20"
                  aria-label={`Retirer ${p.nickname}`}
                >
                  Retirer
                </button>
              )}
            </motion.li>
          );
        })}
      </AnimatePresence>
      {Array.from({ length: empty }, (_, i) => (
        <li key={`empty-${i}`} className="flex items-center gap-3 rounded-lg border border-dashed border-white/10 px-4 py-3 text-ivory-200/30">
          <span className="h-10 w-10 rounded-full border border-dashed border-white/15" />
          Place libre
        </li>
      ))}
    </ul>
  );
}
