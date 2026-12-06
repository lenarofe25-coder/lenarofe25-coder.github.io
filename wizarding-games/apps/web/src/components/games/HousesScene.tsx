"use client";

import { HOUSE_BATTLE, HOUSE_IDS, HOUSES, type HouseId, type PlayerView } from "@wg/shared";
import { HouseCrest } from "@/components/art/HouseCrest";
import { houseAccent } from "@/components/art/color";
import { sfx } from "@/lib/audio/sfx";
import type { TournamentConnection, TournamentSnapshot } from "@/lib/net/connection";
import { FxLayer, GameClock, Medallion, NameTag, SceneToken, useServerNow } from "./common";

/** Grande arène : dallage, quatre camps aux couleurs des maisons, zone des reliques au centre. */
function Arena({ active }: { active: HouseId[] }) {
  const f = HOUSE_BATTLE.floor;
  return (
    <svg viewBox="0 0 1600 900" className="absolute inset-0 size-full" aria-hidden>
      <defs>
        <pattern id="hb-tiles" width="80" height="80" patternUnits="userSpaceOnUse">
          <rect width="80" height="80" fill="#3a3128" />
          <rect x="2" y="2" width="76" height="76" fill="#453a2f" />
          <path d="M0 0 L80 80 M80 0 L0 80" stroke="#2c241c" strokeWidth="1" opacity="0.4" />
        </pattern>
        <radialGradient id="hb-center" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#e9c46a" stopOpacity="0.28" />
          <stop offset="1" stopColor="#e9c46a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="1600" height="900" fill="#17110c" />
      <rect x={f.minX - 40} y={f.minY - 40} width={f.maxX - f.minX + 80} height={f.maxY - f.minY + 80} rx="30" fill="url(#hb-tiles)" stroke="#c9a45c" strokeWidth="5" />
      <ellipse cx={HOUSE_BATTLE.center.x} cy={HOUSE_BATTLE.center.y} rx={HOUSE_BATTLE.relicZone * 1.45} ry={HOUSE_BATTLE.relicZone * 0.85} fill="url(#hb-center)" stroke="#e9c46a" strokeOpacity="0.35" strokeWidth="3" strokeDasharray="12 10" />
      {HOUSE_IDS.map((h) => {
        const b = HOUSE_BATTLE.bases[h];
        const on = active.includes(h);
        return (
          <g key={h} opacity={on ? 1 : 0.35}>
            <circle cx={b.x} cy={b.y} r={HOUSE_BATTLE.baseRadius} fill={HOUSES[h].primary} opacity="0.45" />
            <circle cx={b.x} cy={b.y} r={HOUSE_BATTLE.baseRadius} fill="none" stroke={HOUSES[h].secondary} strokeWidth="5" strokeDasharray="16 8" />
          </g>
        );
      })}
    </svg>
  );
}

function Warrior({ p, now }: { p: PlayerView; now: number }) {
  const stunned = p.stunUntil > now;
  const shielded = p.shieldUntil > now;
  const capturing = p.actionAt > now && !!p.status;
  return (
    <SceneToken x={p.x} y={p.y} smoothMs={60}>
      <div data-warrior={p.nickname} data-carry={p.carry ? 1 : 0} style={{ filter: stunned ? "grayscale(0.8) brightness(0.8)" : undefined }}>
        {shielded && <span className="absolute inset-[-12px] rounded-full border-4 border-[#cfe8ff]" style={{ boxShadow: "0 0 18px 6px rgb(190 225 255 / 0.7)" }} />}
        {capturing && <span className="absolute inset-[-16px] rounded-full border-4 border-dashed border-gold-300" style={{ animation: "shield-spin 1.2s linear infinite" }} />}
        <Medallion player={p} size={50} />
        {p.carry && (
          <span className="absolute -top-5 left-1/2 block size-[22px] -translate-x-1/2 rotate-45 rounded-[3px] border-2 border-[#fff3c4]" style={{ background: "linear-gradient(135deg, #ffe28a, #b8862a)", boxShadow: "0 0 12px 4px rgb(255 214 90 / 0.6)" }} />
        )}
        {stunned && <span className="absolute -top-7 left-1/2 -translate-x-1/2 text-[24px]">💫</span>}
        <NameTag player={p} />
      </div>
    </SceneToken>
  );
}

export function HousesScene({ snapshot, connection, remaining }: { snapshot: TournamentSnapshot; connection: TournamentConnection | null; remaining: number }) {
  const now = useServerNow(connection, !snapshot.paused);
  const players = snapshot.players;
  const active = HOUSE_IDS.filter((h) => players.some((p) => p.house === h));
  const members = (h: HouseId) => players.filter((p) => p.house === h).length;
  const name = (id?: string) => players.find((p) => p.id === id)?.nickname ?? "";
  return (
    <>
      <Arena active={active} />
      {active.map((h) => {
        const b = HOUSE_BATTLE.bases[h];
        const bank = snapshot.bank[h] ?? 0;
        const avg = members(h) ? bank / members(h) : 0;
        return (
          <div key={h} className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center" style={{ left: b.x, top: b.y, zIndex: 500 }} data-base={h} data-bank={bank}>
            <HouseCrest house={h} showName={false} className="w-[74px] opacity-90 drop-shadow-[0_4px_6px_#000]" />
            <p className="mt-1 rounded-[2px] bg-black/70 px-2 text-center text-[20px] font-semibold" style={{ color: houseAccent(h) }}>
              {bank} relique{bank > 1 ? "s" : ""}
              <span className="block text-[14px] text-ivory-200 italic">{avg.toFixed(1)} par sorcier</span>
            </p>
          </div>
        );
      })}
      {snapshot.entities
        .filter((e) => e.kind === "relic")
        .map((e) => (
          <SceneToken key={e.id} x={e.x} y={e.y} smoothMs={0}>
            <span className="block size-[26px] rotate-45 rounded-[3px] border-2 border-[#fff3c4]" style={{ background: "linear-gradient(135deg, #ffe28a, #b8862a)", boxShadow: "0 0 14px 5px rgb(255 214 90 / 0.55)", animation: "glow-pulse 1.6s ease-in-out infinite" }} data-relic />
          </SceneToken>
        ))}
      {players.map((p) => (
        <Warrior key={p.id} p={p} now={now} />
      ))}
      <FxLayer
        connection={connection}
        describe={(f) => {
          if (f.e === "deposit") return { x: f.x!, y: f.y!, color: "#ffe28a", text: "+1 relique !", sound: () => sfx.chime() };
          if (f.e === "steal") return { x: f.x!, y: f.y!, color: "#ff9a4a", text: `${name(f.id)} vole une relique !`, sound: () => sfx.sparks(true) };
          if (f.e === "stun") return { x: f.x!, y: f.y!, color: "#5aa8ff", text: "Stupéfix !", sound: () => sfx.hit() };
          if (f.e === "blocked") return { x: f.x!, y: f.y!, color: "#cfe8ff", text: "Protego !", sound: () => sfx.block() };
          if (f.e === "pick") return { x: f.x!, y: f.y!, color: "#ffe28a", sound: () => sfx.sparks() };
          if (f.e === "miss") return { x: f.x!, y: f.y!, color: "#5aa8ff" };
          return null;
        }}
      />
      {snapshot.stage === "play" && <GameClock remaining={remaining} sub="Maisons classées à la moyenne de reliques par sorcier" />}
    </>
  );
}

