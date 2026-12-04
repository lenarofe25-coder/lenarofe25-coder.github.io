"use client";

import { HOUSES, isHouseId, type PlayerView } from "@wg/shared";
import { AnimatePresence, motion } from "framer-motion";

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
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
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
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-display text-lg font-bold"
                style={{
                  background: house ? house.primary : "#1b2750",
                  color: house ? house.secondary : "#e2c06d",
                  boxShadow: `0 0 0 2px ${house ? house.secondary : "rgb(226 192 109 / 0.4)"}`,
                }}
                aria-hidden
              >
                {[...p.nickname][0]?.toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xl font-semibold text-ivory-50">{p.nickname}</span>
                <span className="block text-sm text-ivory-200/70">
                  {house ? house.name : "Choix de la maison…"}
                  {!p.connected && " · déconnecté"}
                </span>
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
