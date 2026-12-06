"use client";

import { HOUSES, POTIONS, POTION_EVENT_TEXT, cauldronSpot, isHouseId, type PlayerView, type PotionEvent } from "@wg/shared";
import { sfx } from "@/lib/audio/sfx";
import type { TournamentConnection, TournamentSnapshot } from "@/lib/net/connection";
import { FxLayer, GameClock, Medallion, useServerNow } from "./common";

/** Cachot aux murs de pierre, étagères de bocaux, torches. */
function Dungeon() {
  return (
    <svg viewBox="0 0 1600 900" className="absolute inset-0 size-full" aria-hidden>
      <defs>
        <pattern id="pt-stone" width="160" height="80" patternUnits="userSpaceOnUse">
          <rect width="160" height="80" fill="#2b2a2c" />
          <rect x="2" y="2" width="76" height="36" rx="3" fill="#353437" />
          <rect x="82" y="2" width="76" height="36" rx="3" fill="#323134" />
          <rect x="-38" y="42" width="76" height="36" rx="3" fill="#333235" />
          <rect x="42" y="42" width="76" height="36" rx="3" fill="#37363a" />
          <rect x="122" y="42" width="76" height="36" rx="3" fill="#313033" />
        </pattern>
        <radialGradient id="pt-torch" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffb54a" stopOpacity="0.45" />
          <stop offset="1" stopColor="#ffb54a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="pt-floor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1d1a18" />
          <stop offset="1" stopColor="#0d0b0a" />
        </linearGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#pt-stone)" />
      <rect y="330" width="1600" height="570" fill="url(#pt-floor)" opacity="0.92" />
      {/* Étagères de bocaux. */}
      {[150, 250].map((y) => (
        <g key={y}>
          <rect x="300" y={y} width="1000" height="10" fill="#4a3220" />
          {Array.from({ length: 22 }, (_, i) => (
            <rect key={i} x={312 + i * 45} y={y - 36 - (i % 3) * 6} width="26" height={36 + (i % 3) * 6} rx="5" fill={POTIONS[i % POTIONS.length]!.color} opacity="0.55" />
          ))}
        </g>
      ))}
      {[120, 1480].map((x) => (
        <g key={x}>
          <circle cx={x} cy="200" r="160" fill="url(#pt-torch)" style={{ animation: "flicker 2.2s ease-in-out infinite" }} />
          <rect x={x - 6} y="200" width="12" height="60" fill="#3b2a18" />
          <path d={`M${x - 14} 200 Q${x} 150 ${x + 14} 200 Z`} fill="#ffb54a" style={{ animation: "flicker 1.4s ease-in-out infinite" }} />
        </g>
      ))}
    </svg>
  );
}

function Cauldron({ p, index, count, now }: { p: PlayerView; index: number; count: number; now: number }) {
  const spot = cauldronSpot(index, count);
  const scale = count > 6 ? 0.82 : 1;
  const potion = POTIONS[p.readyA % POTIONS.length] ?? POTIONS[0];
  const resting = p.actionAt > now;
  const failed = resting && p.status === "fail";
  const done = resting && p.status === "done";
  const liquid = failed ? "#4a4a3a" : potion.color;
  const house = isHouseId(p.house) ? HOUSES[p.house] : null;
  return (
    <div className="absolute" style={{ left: spot.x, top: spot.y, transform: `translate(-50%, -50%) scale(${scale})`, zIndex: 100 + index }} data-cauldron={p.nickname} data-potions={p.progress} data-step={p.stat2}>
      <div className="relative flex w-[200px] flex-col items-center">
        {/* Vapeur, bulles, explosion. */}
        <div className="pointer-events-none absolute -top-[54px] h-[80px] w-[120px]">
          {!failed &&
            [0, 1, 2].map((i) => (
              <span key={i} className="absolute bottom-0 block size-[16px] rounded-full" style={{ left: 22 + i * 32, background: liquid, opacity: 0.7, animation: `bubble-up ${p.carry ? 0.9 : 1.8}s ease-out ${i * 0.4}s infinite` }} />
            ))}
          {failed && <span className="absolute inset-0 rounded-full bg-[radial-gradient(circle,#6b6b5b_0%,#2a2a22aa_45%,transparent_70%)]" style={{ animation: "fx-burst 1.1s ease-out" }} />}
          {done && <span className="absolute inset-[-20px] rounded-full bg-[radial-gradient(circle,#fff6c8_0%,#f2c94c88_35%,transparent_70%)]" style={{ animation: "glow-pulse 0.6s ease-in-out infinite" }} />}
        </div>
        <svg width="170" height="130" viewBox="0 0 170 130" style={{ animation: failed ? "hit-shake 0.4s" : undefined }}>
          <ellipse cx="85" cy="122" rx="62" ry="7" fill="#000" opacity="0.45" />
          {/* Feu sous le chaudron : il ronfle quand on chauffe. */}
          <g opacity={p.carry ? 1 : 0.35}>
            {[55, 85, 115].map((x) => (
              <path key={x} d={`M${x - 12} 124 Q${x} ${p.carry ? 82 : 104} ${x + 12} 124 Z`} fill={p.carry ? "#ff8a2e" : "#a4521c"} style={{ animation: "flicker 0.5s ease-in-out infinite" }} />
            ))}
          </g>
          <path d="M18 40 Q14 112 85 116 Q156 112 152 40 Z" fill="#1c1c1f" stroke="#4a4a50" strokeWidth="3" />
          <ellipse cx="85" cy="40" rx="70" ry="16" fill="#2a2a2e" stroke="#5a5a60" strokeWidth="4" />
          <ellipse cx="85" cy="42" rx="60" ry="11" fill={liquid} />
          <ellipse cx="70" cy="40" rx="20" ry="4" fill="#fff" opacity="0.35" />
          <rect x="6" y="36" width="14" height="8" rx="3" fill="#4a4a50" />
          <rect x="150" y="36" width="14" height="8" rx="3" fill="#4a4a50" />
        </svg>
        {/* Jauge de chaleur et avancement de la recette (le contenu reste secret). */}
        <div className="mt-1 h-[9px] w-[150px] rounded-full bg-black/70">
          <div className="h-full rounded-full" style={{ width: `${Math.round(p.meter * 100)}%`, background: "linear-gradient(90deg, #f2c94c, #ff5a2e)", transition: "width 0.1s linear" }} />
        </div>
        <div className="mt-1 flex gap-[5px]">
          {Array.from({ length: p.goal }, (_, i) => (
            <span key={i} className="block size-[11px] rounded-full border border-gold-500/70" style={{ background: i < p.stat2 || done ? "#e9c46a" : "transparent" }} />
          ))}
        </div>
        <div className="mt-1 flex items-center gap-2 rounded-[2px] bg-black/70 px-2 py-0.5" style={{ borderBottom: `3px solid ${house?.primary ?? "#555"}` }}>
          <Medallion player={p} size={30} />
          <span className="max-w-[110px] truncate text-[18px] font-semibold text-ivory-50">{p.nickname}</span>
          <span className="font-serif text-[22px] font-semibold text-gold-300">{p.progress}</span>
        </div>
      </div>
    </div>
  );
}

export function PotionsScene({ snapshot, connection, remaining }: { snapshot: TournamentSnapshot; connection: TournamentConnection | null; remaining: number }) {
  const now = useServerNow(connection, !snapshot.paused);
  const players = snapshot.players;
  const event = snapshot.event && snapshot.eventUntil > now ? (snapshot.event as PotionEvent) : null;
  return (
    <>
      <Dungeon />
      {event && (
        <div className="absolute inset-0" style={{ zIndex: 50, background: event === "fire" ? "radial-gradient(ellipse at 50% 100%, rgb(255 100 30 / 0.35), transparent 70%)" : event === "snape" ? "rgb(10 10 30 / 0.35)" : "transparent" }} />
      )}
      {players.map((p, i) => (
        <Cauldron key={p.id} p={p} index={i} count={players.length} now={now} />
      ))}
      <FxLayer
        connection={connection}
        describe={(f) => {
          const i = players.findIndex((p) => p.id === f.id);
          const spot = i >= 0 ? cauldronSpot(i, players.length) : { x: 800, y: 450 };
          if (f.e === "brew") return { x: spot.x, y: spot.y - 60, color: "#ffe28a", text: f.v === 2 ? "Potion ×2 !" : "Potion réussie !", sound: () => sfx.chime() };
          if (f.e === "boom") return { x: spot.x, y: spot.y - 60, color: "#9a9a7a", text: "Boum !", sound: () => sfx.boom() };
          if (f.e === "event") return { x: 800, y: 330, color: "#ff9a4a", sound: () => sfx.tick(true) };
          return null;
        }}
      />
      {snapshot.stage === "play" && <GameClock remaining={remaining} sub="Chacun suit la recette secrète de son téléphone" />}
      {event && snapshot.stage === "play" && (
        <div className="absolute top-[96px] left-1/2 -translate-x-1/2" style={{ zIndex: 3000 }} data-potion-event={event}>
          <p className="parchment rounded-[2px] px-6 py-2 text-center text-[28px] font-semibold text-burgundy-700 shadow-[0_6px_16px_rgb(0_0_0/0.7)]">{POTION_EVENT_TEXT[event]}</p>
        </div>
      )}
    </>
  );
}
