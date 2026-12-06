"use client";

import { DIRS, MAZE, WALL, decodeWalls, type MazeLayout, type PlayerView } from "@wg/shared";
import { memo, useMemo } from "react";
import { sfx } from "@/lib/audio/sfx";
import type { TournamentConnection, TournamentSnapshot } from "@/lib/net/connection";
import { FxLayer, GameClock, Medallion, SceneToken, useServerNow } from "./common";

const C = MAZE.cell;
const sx = (x: number) => MAZE.originX + (x + 0.5) * C;
const sy = (y: number) => MAZE.originY + (y + 0.5) * C;

function parseLayout(text: string): MazeLayout | null {
  if (!text) return null;
  try {
    return JSON.parse(text) as MazeLayout;
  } catch {
    return null;
  }
}

/** Plan du labyrinthe : haies de la forêt, murs mobiles, passages secrets révélés, portails, sortie. */
const MazeMap = memo(function MazeMap({ layout, unlocked }: { layout: MazeLayout; unlocked: boolean }) {
  const walls = decodeWalls(layout.walls);
  const segs: string[] = [];
  const key = (c: number, bit: number) => `${c}:${bit}`;
  const special = new Set<string>();
  for (const m of layout.movers) special.add(key(m.c, m.bit));
  for (const s of layout.secrets) special.add(key(s.c, s.bit));
  walls.forEach((w, c) => {
    const x = c % MAZE.cols;
    const y = Math.floor(c / MAZE.cols);
    const x0 = MAZE.originX + x * C;
    const y0 = MAZE.originY + y * C;
    // Chaque mur dessiné une fois : haut et gauche de chaque case, plus les bords droit et bas.
    if (w & WALL.N && !special.has(key(c, WALL.N)) && !(y > 0 && special.has(key(c - MAZE.cols, WALL.S)))) segs.push(`M${x0} ${y0}h${C}`);
    if (w & WALL.W && !special.has(key(c, WALL.W)) && !(x > 0 && special.has(key(c - 1, WALL.E)))) segs.push(`M${x0} ${y0}v${C}`);
    if (x === MAZE.cols - 1 && w & WALL.E) segs.push(`M${x0 + C} ${y0}v${C}`);
    if (y === MAZE.rows - 1 && w & WALL.S) segs.push(`M${x0} ${y0 + C}h${C}`);
  });
  const edge = (c: number, bit: number) => {
    const x = c % MAZE.cols;
    const y = Math.floor(c / MAZE.cols);
    const x0 = MAZE.originX + x * C;
    const y0 = MAZE.originY + y * C;
    const d = DIRS.find((e) => e.bit === bit)!;
    if (d.dy) {
      const yy = d.dy < 0 ? y0 : y0 + C;
      return { x1: x0, y1: yy, x2: x0 + C, y2: yy };
    }
    const xx = d.dx < 0 ? x0 : x0 + C;
    return { x1: xx, y1: y0, x2: xx, y2: y0 + C };
  };
  const exit = { x: layout.exit % MAZE.cols, y: Math.floor(layout.exit / MAZE.cols) };
  return (
    <svg viewBox="0 0 1600 900" className="absolute inset-0 size-full" aria-hidden>
      <defs>
        <radialGradient id="mz-ground" cx="0.5" cy="0.55" r="0.75">
          <stop offset="0" stopColor="#2c3a22" />
          <stop offset="1" stopColor="#10170d" />
        </radialGradient>
        <filter id="mz-glow">
          <feGaussianBlur stdDeviation="4" />
        </filter>
      </defs>
      <rect width="1600" height="900" fill="#0a0f09" />
      <rect x={MAZE.originX} y={MAZE.originY} width={MAZE.cols * C} height={MAZE.rows * C} fill="url(#mz-ground)" />
      {layout.starts.map((s) => (
        <rect key={s} x={MAZE.originX + (s % MAZE.cols) * C + 4} y={MAZE.originY + Math.floor(s / MAZE.cols) * C + 4} width={C - 8} height={C - 8} rx="6" fill="#c9a45c" opacity="0.14" />
      ))}
      {/* Haies : un trait épais sombre puis un liseré feuillu. */}
      <path d={segs.join("")} stroke="#0c1a0a" strokeWidth="16" strokeLinecap="round" fill="none" />
      <path d={segs.join("")} stroke="#3f6b2c" strokeWidth="10" strokeLinecap="round" fill="none" />
      <path d={segs.join("")} stroke="#6f9a4a" strokeWidth="3" strokeLinecap="round" strokeDasharray="2 9" fill="none" />
      {layout.movers.map((m) => {
        const e = edge(m.c, m.bit);
        return m.closed ? (
          <g key={`m${m.c}-${m.bit}`} data-mover="closed">
            <line {...e} stroke="#7a4fd0" strokeWidth="16" strokeLinecap="round" filter="url(#mz-glow)" opacity="0.8" />
            <line {...e} stroke="#b79cff" strokeWidth="8" strokeLinecap="round" />
          </g>
        ) : (
          <line key={`m${m.c}-${m.bit}`} {...e} stroke="#b79cff" strokeWidth="3" strokeDasharray="3 7" opacity="0.6" data-mover="open" />
        );
      })}
      {layout.secrets.map((s) => {
        const e = edge(s.c, s.bit);
        return s.open ? (
          <line key={`s${s.c}-${s.bit}`} {...e} stroke="#ffe28a" strokeWidth="3" strokeDasharray="4 6" opacity="0.8" data-secret="open" />
        ) : (
          // Passage secret encore caché : il ressemble à une haie ordinaire.
          <g key={`s${s.c}-${s.bit}`}>
            <line {...e} stroke="#0c1a0a" strokeWidth="16" strokeLinecap="round" />
            <line {...e} stroke="#3f6b2c" strokeWidth="10" strokeLinecap="round" />
          </g>
        );
      })}
      {layout.portals.map(([a, b], i) =>
        [a, b].map((c) => (
          <g key={`${i}-${c}`} transform={`translate(${sx(c % MAZE.cols)}, ${sy(Math.floor(c / MAZE.cols))})`}>
            <circle r="22" fill={i ? "#2aa0c8" : "#c84aa8"} opacity="0.3" filter="url(#mz-glow)" />
            <circle r="17" fill="none" stroke={i ? "#7fe0ff" : "#ff8fe0"} strokeWidth="4" strokeDasharray="10 6" style={{ animation: "shield-spin 3s linear infinite", transformOrigin: "center" }} />
          </g>
        )),
      )}
      <g transform={`translate(${sx(exit.x)}, ${sy(exit.y)})`} data-exit={unlocked ? "open" : "locked"}>
        <circle r="34" fill={unlocked ? "#ffe28a" : "#6b5a3a"} opacity="0.35" filter="url(#mz-glow)" style={{ animation: "glow-pulse 1.6s ease-in-out infinite" }} />
        <path d="M-17 22 V-6 Q-17 -24 0 -24 Q17 -24 17 -6 V22 Z" fill="#4a2e14" stroke="#c9a45c" strokeWidth="3" />
        <circle cx="9" cy="3" r="3" fill="#c9a45c" />
      </g>
    </svg>
  );
});

function Spider({ active }: { active: boolean }) {
  return (
    <svg width="52" height="46" viewBox="-23 -20 46 40" style={{ opacity: active ? 1 : 0.5, filter: "drop-shadow(0 0 6px rgb(255 80 40 / 0.55))" }} data-creature>
      {[-1, 1].map((s) =>
        [-12, -4, 4, 12].map((y) => <path key={`${s}${y}`} d={`M${s * 6} ${y * 0.4} Q${s * 16} ${y - 8} ${s * 21} ${y + 4}`} stroke="#8a6a4a" strokeWidth="3" fill="none" />),
      )}
      <ellipse cx="0" cy="4" rx="11" ry="12" fill="#5a4632" stroke="#a88a62" strokeWidth="1.5" />
      <circle cx="0" cy="-9" r="7" fill="#6a5440" stroke="#a88a62" strokeWidth="1.5" />
      <circle cx="-3" cy="-10" r="1.6" fill="#ff4a2e" />
      <circle cx="3" cy="-10" r="1.6" fill="#ff4a2e" />
    </svg>
  );
}

function Explorer({ p, now }: { p: PlayerView; now: number }) {
  if (p.finishedAt) return null;
  const frozen = p.stunUntil > now;
  const guarded = !frozen && p.shieldUntil > now;
  const boosted = p.boostUntil > now;
  return (
    <SceneToken x={sx(p.x)} y={sy(p.y)} smoothMs={60} z={100}>
      <div data-explorer={p.nickname} data-relics={p.progress} style={{ opacity: guarded ? 0.6 : 1, filter: frozen ? "grayscale(1) brightness(1.3)" : undefined }}>
        {boosted && <span className="absolute inset-[-8px] rounded-full" style={{ boxShadow: "0 0 16px 6px rgb(120 230 140 / 0.7)" }} />}
        <Medallion player={p} size={40} />
        {p.progress > 0 && (
          <span className="absolute -top-2 -right-3 flex size-[22px] items-center justify-center rounded-full border border-black bg-gold-300 text-[14px] font-bold text-ink">{p.progress}</span>
        )}
      </div>
    </SceneToken>
  );
}

export function MazeScene({ snapshot, connection, remaining }: { snapshot: TournamentSnapshot; connection: TournamentConnection | null; remaining: number }) {
  const now = useServerNow(connection, !snapshot.paused);
  const layout = useMemo(() => parseLayout(snapshot.layout), [snapshot.layout]);
  const players = snapshot.players;
  const name = (id?: string) => players.find((p) => p.id === id)?.nickname ?? "";
  const escaped = players.filter((p) => p.finishedAt).sort((a, b) => a.finishedAt - b.finishedAt);
  const unlocked = players.some((p) => p.progress >= MAZE.relicsToExit);
  if (!layout) return <div className="absolute inset-0 bg-[#0a0f09]" />;
  return (
    <>
      <MazeMap layout={layout} unlocked={unlocked} />
      {snapshot.entities.map((e) =>
        e.kind === "creature" ? (
          <SceneToken key={e.id} x={sx(e.x)} y={sy(e.y)} smoothMs={60} z={90}>
            <Spider active={e.active} />
          </SceneToken>
        ) : e.kind === "relic" ? (
          <SceneToken key={e.id} x={sx(e.x)} y={sy(e.y)} smoothMs={0}>
            <span className="block size-[24px] rotate-45 rounded-[3px] border-2 border-[#fff3c4]" style={{ background: "linear-gradient(135deg, #ffe28a, #b8862a)", boxShadow: "0 0 14px 5px rgb(255 214 90 / 0.55)", animation: "glow-pulse 1.6s ease-in-out infinite" }} data-relic />
          </SceneToken>
        ) : e.kind === "boost" ? (
          <SceneToken key={e.id} x={sx(e.x)} y={sy(e.y)} smoothMs={0}>
            <span className="block h-[26px] w-[16px] rounded-b-[8px] rounded-t-[3px] border border-[#d9ffd9]" style={{ background: "linear-gradient(180deg, #d9ffd9 0 25%, #4ac85a 25%)", boxShadow: "0 0 12px 4px rgb(90 220 110 / 0.5)" }} data-boost />
          </SceneToken>
        ) : null,
      )}
      {players.map((p) => (
        <Explorer key={p.id} p={p} now={now} />
      ))}
      <FxLayer
        connection={connection}
        describe={(f) => {
          if (f.e === "relic") return { x: f.x!, y: f.y!, color: "#ffe28a", text: `${f.v}/${MAZE.relicsToExit}`, sound: () => sfx.chime() };
          if (f.e === "boost") return { x: f.x!, y: f.y!, color: "#7be08a", text: "Vitesse !", sound: () => sfx.sparks() };
          if (f.e === "caught") return { x: f.x!, y: f.y!, color: "#ff5a3a", text: `${name(f.id)} attrapé !`, sound: () => sfx.hit() };
          if (f.e === "portal") return { x: f.x!, y: f.y!, color: "#c88aff", sound: () => sfx.sparks(true) };
          if (f.e === "revelio") return { x: f.x!, y: f.y!, color: "#fff3c4", text: f.v ? "Passage révélé !" : "Révélio", sound: () => sfx.cast("lumos") };
          if (f.e === "escape") return { x: f.x!, y: f.y!, color: "#ffd34d", text: `${name(f.id)} s'échappe !`, sound: () => sfx.victory() };
          if (f.e === "walls") return { x: 800, y: 60, color: "#b79cff", sound: () => sfx.block() };
          return null;
        }}
      />
      {snapshot.stage === "play" && <GameClock remaining={remaining} sub={escaped.length ? `Sortis : ${escaped.map((p) => p.nickname).join(", ")}` : `${MAZE.relicsToExit} reliques ouvrent la porte du centre`} />}
      <div className="absolute top-[8px] left-[12px] flex max-w-[560px] flex-wrap gap-1.5" style={{ zIndex: 3000 }}>
        {players.slice(0, 6).map((p) => (
          <ScoreChip key={p.id} p={p} />
        ))}
      </div>
      <div className="absolute top-[8px] right-[12px] flex max-w-[560px] flex-wrap justify-end gap-1.5" style={{ zIndex: 3000 }}>
        {players.slice(6).map((p) => (
          <ScoreChip key={p.id} p={p} />
        ))}
      </div>
    </>
  );
}

function ScoreChip({ p }: { p: PlayerView }) {
  return (
    <span className={`dark-wood flex items-center gap-1 rounded-full border px-1.5 py-[2px] ${p.finishedAt ? "border-gold-300" : "border-gold-600/40"}`}>
      <Medallion player={p} size={26} />
      <span className="max-w-[70px] truncate text-[14px] text-ivory-50">{p.nickname}</span>
      <span className="text-[15px] font-semibold text-gold-300">{p.finishedAt ? "✓" : `${p.progress}◆`}</span>
    </span>
  );
}
