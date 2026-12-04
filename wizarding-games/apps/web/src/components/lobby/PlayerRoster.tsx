"use client";

import { CHARACTERS_BY_ID, CUSTOM_CHARACTER_ID, HOUSES, isHouseId, type PlayerView } from "@wg/shared";
import { AnimatePresence, motion } from "framer-motion";
import { Avatar, avatarFromPlayer } from "@/components/art/Avatar";
import { HouseCrest } from "@/components/art/HouseCrest";

function RosterAvatar({ player }: { player: PlayerView }) {
  const { characterName, ...art } = avatarFromPlayer(player);
  return <Avatar {...art} framing="face" className="size-full" title={characterName || player.nickname} />;
}

/** Registre des sorciers, écrit à l'encre sur parchemin (à placer dans un <Frame material="parchment">). */
export function PlayerRoster({
  players,
  maxPlayers,
  onKick,
}: {
  players: PlayerView[];
  maxPlayers: number;
  onKick?: (player: PlayerView) => void;
}) {
  const empty = Math.max(0, maxPlayers - players.length);
  return (
    <ol className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
      <AnimatePresence initial={false}>
        {players.map((p, i) => {
          const house = isHouseId(p.house) ? p.house : null;
          return (
            <motion.li
              key={p.id}
              layout
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className={`flex items-center gap-3 border-b border-ink/25 py-2 text-ink ${p.connected ? "" : "opacity-55"}`}
            >
              <span className="w-5 text-right font-serif text-sm text-ink-soft italic">{i + 1}.</span>
              <span className="size-11 shrink-0 overflow-hidden rounded-full border-2 border-[#8a6524] bg-[#2a2018]">
                <RosterAvatar player={p} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-lg leading-tight font-semibold">{p.nickname}</span>
                <span className="block truncate text-sm leading-tight text-ink-soft italic">
                  {CHARACTERS_BY_ID.get(p.character)?.name ?? (p.character === CUSTOM_CHARACTER_ID ? "Sorcier personnalisé" : "en train de se présenter…")}
                  {house && `, ${HOUSES[house].name}`}
                  {!p.connected && " — déconnecté"}
                </span>
              </span>
              {house && <HouseCrest house={house} showName={false} className="w-7 shrink-0" />}
              {p.ready ? (
                <span className="wax-seal smallcaps flex size-10 shrink-0 items-center justify-center rounded-full text-[0.7rem]" title="Prêt">
                  prêt
                </span>
              ) : (
                <span className="w-10 shrink-0 text-center text-xs text-ink-soft italic">en cours</span>
              )}
              {onKick && (
                <button
                  type="button"
                  onClick={() => onKick(p)}
                  className="smallcaps shrink-0 text-sm text-burgundy-700 underline decoration-dotted underline-offset-4 hover:text-burgundy-600"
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
        <li key={`empty-${i}`} className="flex items-center gap-3 border-b border-ink/15 py-2 text-ink/35 italic">
          <span className="w-5 text-right text-sm">{players.length + i + 1}.</span>
          <span className="size-11 shrink-0 rounded-full border border-dashed border-ink/25" />
          place libre
        </li>
      ))}
    </ol>
  );
}
