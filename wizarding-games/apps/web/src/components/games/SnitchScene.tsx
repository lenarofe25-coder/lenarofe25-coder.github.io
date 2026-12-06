"use client";

import { SNITCH, SNITCH_TOTAL_HOOPS, type PlayerView } from "@wg/shared";
import { sfx } from "@/lib/audio/sfx";
import type { TournamentConnection, TournamentSnapshot } from "@/lib/net/connection";
import { FxLayer, GameClock, LiveBoard, Medallion, NameTag, SceneToken, useServerNow } from "./common";

/** Terrain de Quidditch vu du ciel : pelouse, tribunes, anneaux dorés numérotés. */
function Pitch() {
  return (
    <svg viewBox="0 0 1600 900" className="absolute inset-0 size-full" aria-hidden>
      <defs>
        <linearGradient id="sn-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2b3e63" />
          <stop offset="0.25" stopColor="#5d7aa0" />
          <stop offset="1" stopColor="#8fa9c2" />
        </linearGradient>
        <radialGradient id="sn-grass" cx="0.5" cy="0.5" r="0.6">
          <stop offset="0" stopColor="#5f8f3e" />
          <stop offset="1" stopColor="#2f5a26" />
        </radialGradient>
        <pattern id="sn-stripes" width="120" height="900" patternUnits="userSpaceOnUse">
          <rect width="60" height="900" fill="#fff" opacity="0.05" />
        </pattern>
      </defs>
      <rect width="1600" height="900" fill="url(#sn-sky)" />
      {/* Tribunes en bois aux couleurs des maisons. */}
      {[["#7f1d1d", 40], ["#1a472a", 420], ["#0e1a40", 800], ["#ecb939", 1180]].map(([c, x]) => (
        <g key={x as number} transform={`translate(${x}, 96)`}>
          <rect width="380" height="40" fill="#3b2a18" />
          <rect y="0" width="380" height="16" fill={c as string} />
          {Array.from({ length: 10 }, (_, i) => (
            <rect key={i} x={i * 38 + 6} y="20" width="26" height="16" fill="#1c130c" opacity="0.6" />
          ))}
        </g>
      ))}
      <ellipse cx="800" cy="520" rx="790" ry="380" fill="url(#sn-grass)" />
      <ellipse cx="800" cy="520" rx="790" ry="380" fill="url(#sn-stripes)" />
      <ellipse cx="800" cy="520" rx="700" ry="320" fill="none" stroke="#e8f0d0" strokeOpacity="0.35" strokeWidth="4" />
      <circle cx="800" cy="520" r="70" fill="none" stroke="#e8f0d0" strokeOpacity="0.35" strokeWidth="4" />
      {/* Trajet conseillé entre les anneaux. */}
      <polygon points={SNITCH.hoops.map((h) => `${h.x},${h.y}`).join(" ")} fill="none" stroke="#f6e7b0" strokeOpacity="0.25" strokeWidth="3" strokeDasharray="10 14" />
      {SNITCH.hoops.map((h, i) => (
        <g key={i} transform={`translate(${h.x}, ${h.y})`}>
          <ellipse cx="0" cy={SNITCH.hoopRadius + 26} rx="30" ry="8" fill="#000" opacity="0.25" />
          <rect x="-4" y="10" width="8" height={SNITCH.hoopRadius + 12} fill="#8a6a2a" />
          <circle r={SNITCH.hoopRadius - 8} fill="none" stroke="#3b2a10" strokeWidth="14" opacity="0.5" />
          <circle r={SNITCH.hoopRadius - 8} fill="none" stroke="#e9c46a" strokeWidth="8" />
          <circle r={SNITCH.hoopRadius - 14} fill="none" stroke="#fff3c4" strokeWidth="2" opacity="0.7" />
          <text y="8" textAnchor="middle" fontFamily="var(--font-title)" fontSize="30" fill="#fff3c4" opacity="0.85">
            {i + 1}
          </text>
        </g>
      ))}
    </svg>
  );
}

function Rider({ p, now }: { p: PlayerView; now: number }) {
  const stunned = p.stunUntil > now;
  const boosting = p.boostUntil > now;
  const rolling = p.actionAt > now;
  const angle = Math.atan2(p.vy, p.vx);
  const speed = Math.hypot(p.vx, p.vy);
  return (
    <SceneToken x={p.x} y={p.y} smoothMs={70}>
      <div data-rider={p.nickname} data-hoops={p.progress} style={{ animation: stunned ? "hit-shake 0.4s" : undefined, opacity: p.finishedAt ? 0.75 : 1 }}>
        {/* Balai orienté dans le sens du vol, traînée quand il accélère. */}
        <div className="absolute top-1/2 left-1/2" style={{ transform: `translate(-50%, -50%) rotate(${speed > 15 ? angle : 0}rad)` }}>
          <svg width="96" height="30" viewBox="0 0 96 30" className="-translate-x-[10px]">
            {boosting && <path d="M0 15 L-60 6 L-60 24 Z" transform="translate(30 0)" fill="#fff3c4" opacity="0.6" />}
            <rect x="20" y="13" width="66" height="4" rx="2" fill="#7a4a1c" />
            <path d="M6 7 L24 12 L24 18 L6 23 Q0 15 6 7 Z" fill="#c8a24a" />
          </svg>
        </div>
        <div style={{ transform: rolling ? "rotate(360deg)" : undefined, transition: rolling ? "transform 0.4s" : undefined }}>
          <Medallion player={p} size={48} ring={p.status === "snitch" ? "#ffd34d" : undefined} />
        </div>
        {stunned && <span className="absolute -top-6 left-1/2 -translate-x-1/2 text-[26px]">💫</span>}
        <NameTag player={p} extra={p.finishedAt ? " ✓" : ""} />
      </div>
    </SceneToken>
  );
}

export function SnitchScene({ snapshot, connection, remaining }: { snapshot: TournamentSnapshot; connection: TournamentConnection | null; remaining: number }) {
  const now = useServerNow(connection, snapshot.stage === "play" && !snapshot.paused);
  const players = snapshot.players;
  const snitch = snapshot.entities.find((e) => e.kind === "snitch");
  const name = (id?: string) => players.find((p) => p.id === id)?.nickname ?? "";
  const rows = [...players]
    .sort((a, b) => (a.finishedAt && b.finishedAt ? a.finishedAt - b.finishedAt : a.finishedAt ? -1 : b.finishedAt ? 1 : b.progress - a.progress))
    .map((p) => ({ player: p, value: p.finishedAt ? "Arrivé" : `${p.progress}/${SNITCH_TOTAL_HOOPS}`, done: !!p.finishedAt }));
  const caught = snitch?.owner ? name(snitch.owner) : "";
  return (
    <>
      <Pitch />
      {snapshot.entities.map((e) => {
        if (e.kind === "orb")
          return (
            <SceneToken key={e.id} x={e.x} y={e.y} smoothMs={0}>
              <span className="block size-[34px] rounded-full" style={{ background: "radial-gradient(circle at 40% 35%, #e6f6ff, #4aa8ff 55%, #1b4f8a)", boxShadow: "0 0 18px 6px rgb(110 190 255 / 0.55)", animation: "glow-pulse 1.4s ease-in-out infinite" }} data-orb />
            </SceneToken>
          );
        if (e.kind === "bludger")
          return (
            <SceneToken key={e.id} x={e.x} y={e.y} smoothMs={55} z={50}>
              <span className="block size-[46px] rounded-full" style={{ background: "radial-gradient(circle at 35% 30%, #6b6b6b, #1a1a1a 70%)", boxShadow: "0 6px 10px rgb(0 0 0 / 0.6)" }} data-bludger />
            </SceneToken>
          );
        if (e.kind === "snitch" && e.active && !e.owner)
          return (
            <SceneToken key={e.id} x={e.x} y={e.y} smoothMs={55} z={80}>
              <div className="relative flex items-center" data-snitch>
                <span className="absolute -left-[26px] h-[14px] w-[26px] rounded-l-full bg-[#f6f1dc]/90" style={{ animation: "wing-flap 0.12s linear infinite" }} />
                <span className="block size-[24px] rounded-full" style={{ background: "radial-gradient(circle at 35% 30%, #fff6c8, #f2c94c 50%, #a8761a)", boxShadow: "0 0 22px 8px rgb(255 214 90 / 0.65)" }} />
                <span className="absolute -right-[26px] h-[14px] w-[26px] rounded-r-full bg-[#f6f1dc]/90" style={{ animation: "wing-flap 0.12s linear infinite" }} />
              </div>
            </SceneToken>
          );
        return null;
      })}
      {players.map((p) => (
        <Rider key={p.id} p={p} now={now} />
      ))}
      <FxLayer
        connection={connection}
        describe={(f) => {
          if (f.e === "hoop" && f.x !== undefined) return { x: f.x, y: f.y!, color: "#ffe28a", text: f.v && f.v % SNITCH.hoops.length === 0 ? `Tour ${f.v / SNITCH.hoops.length} !` : undefined, sound: () => sfx.chime() };
          if (f.e === "orb") return { x: f.x!, y: f.y!, color: "#7cc4ff", text: "+5", sound: () => sfx.sparks() };
          if (f.e === "bludger") return { x: f.x!, y: f.y!, color: "#ff6a4a", text: "Cognard !", sound: () => sfx.hit() };
          if (f.e === "finish") return { x: f.x!, y: f.y!, color: "#ffd34d", text: `${name(f.id)} arrive !`, sound: () => sfx.victory() };
          if (f.e === "snitch") return { x: f.x!, y: f.y!, color: "#ffd34d", text: "Vif d'or attrapé !", sound: () => sfx.victory() };
          if (f.e === "snitch-in") return { x: f.x ?? 800, y: f.y ?? 300, color: "#ffd34d", text: "Le Vif d'or est lâché !", sound: () => sfx.chime() };
          return null;
        }}
      />
      {snapshot.stage === "play" && (
        <GameClock remaining={remaining} sub={caught ? `Vif d'or attrapé par ${caught}` : snitch?.active ? "Le Vif d'or est dans le ciel !" : `${SNITCH.laps} tours · ${SNITCH.hoops.length} anneaux par tour`} />
      )}
      {(snapshot.stage === "play" || snapshot.stage === "countdown") && <LiveBoard rows={rows} title="Anneaux franchis" />}
    </>
  );
}
