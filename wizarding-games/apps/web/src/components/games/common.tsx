"use client";

import {
  GAME_INFO,
  HOUSE_IDS,
  HOUSES,
  countdownDigit,
  housePointsFrom,
  isHouseId,
  isTournamentGame,
  type FxMessage,
  type PlayerView,
} from "@wg/shared";
import { AnimatePresence, motion } from "framer-motion";
import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Avatar, avatarFromPlayer } from "@/components/art/Avatar";
import { HouseCrest } from "@/components/art/HouseCrest";
import { houseAccent } from "@/components/art/color";
import { Divider } from "@/components/ui/Ornaments";
import { sfx } from "@/lib/audio/sfx";
import type { TournamentConnection, TournamentSnapshot } from "@/lib/net/connection";

export const NUMBER_WORDS = ["", "Première", "Deuxième", "Troisième", "Quatrième", "Cinquième"];

/** Heure serveur rafraîchie régulièrement (boucliers, recharges, étourdissements). */
export function useServerNow(connection: TournamentConnection | null, active = true, ms = 100): number {
  const [now, setNow] = useState(() => connection?.clock.serverNow() ?? Date.now());
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(connection?.clock.serverNow() ?? Date.now()), ms);
    return () => clearInterval(t);
  }, [connection, active, ms]);
  return now;
}

export function formatClock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function ordinal(place: number): string {
  return place === 1 ? "1er" : `${place}e`;
}

/** Médaillon d'un sorcier (portrait cerclé aux couleurs de sa maison). */
export const Medallion = memo(function Medallion({ player, size = 44, ring }: { player: PlayerView; size?: number; ring?: string }) {
  const { characterName: _c, ...art } = avatarFromPlayer(player);
  const house = isHouseId(player.house) ? HOUSES[player.house] : null;
  return (
    <span
      className="block shrink-0 overflow-hidden rounded-full"
      style={{ width: size, height: size, background: house?.primary ?? "#2a2018", border: `3px solid ${ring ?? (house ? houseAccent(house.id) : "#c9a45c")}`, boxShadow: "0 3px 8px rgb(0 0 0 / 0.7)" }}
    >
      <Avatar {...art} framing="face" className="size-full" />
    </span>
  );
});

/**
 * Sorcier posé dans une scène : positionné en (x, y) de la scène 1600 × 900, déplacement adouci
 * entre deux mises à jour du serveur (aucune prédiction locale).
 */
export function SceneToken({ x, y, children, z = 0, smoothMs = 90, className = "" }: { x: number; y: number; children: ReactNode; z?: number; smoothMs?: number; className?: string }) {
  return (
    <div
      className={`pointer-events-none absolute top-0 left-0 ${className}`}
      style={{ transform: `translate(${x}px, ${y}px)`, transition: `transform ${smoothMs}ms linear`, zIndex: 1000 + Math.round(y) + z }}
      data-sx={Math.round(x)}
      data-sy={Math.round(y)}
    >
      <div className="relative -translate-x-1/2 -translate-y-1/2">{children}</div>
    </div>
  );
}

export function NameTag({ player, extra }: { player: PlayerView; extra?: ReactNode }) {
  return (
    <span className="absolute top-full left-1/2 mt-1 -translate-x-1/2 rounded-[2px] bg-black/70 px-1.5 text-[15px] leading-tight font-semibold whitespace-nowrap text-ivory-50">
      {player.nickname}
      {extra}
    </span>
  );
}

/** Effets ponctuels (étincelles, « +1 », explosions) aux coordonnées envoyées par le serveur. */
export function FxLayer({
  connection,
  describe,
}: {
  connection: TournamentConnection | null;
  /** Ce qu'il faut dessiner pour un effet ; null = rien. */
  describe: (fx: Extract<FxMessage, { k: "arena" }>) => { x: number; y: number; text?: string; color: string; sound?: () => void } | null;
}) {
  const [bursts, setBursts] = useState<{ id: number; x: number; y: number; text?: string; color: string }[]>([]);
  const describeRef = useRef(describe);
  describeRef.current = describe;
  useEffect(() => {
    if (!connection) return;
    let n = 0;
    return connection.onFx((list) => {
      const add: { id: number; x: number; y: number; text?: string; color: string }[] = [];
      for (const f of list) {
        if (f.k !== "arena") continue;
        const d = describeRef.current(f);
        if (!d) continue;
        d.sound?.();
        add.push({ id: ++n, x: d.x, y: d.y, text: d.text, color: d.color });
      }
      if (!add.length) return;
      setBursts((b) => [...b.slice(-24), ...add]);
      const ids = new Set(add.map((a) => a.id));
      setTimeout(() => setBursts((b) => b.filter((x) => !ids.has(x.id))), 1300);
    });
  }, [connection]);
  return (
    <div className="pointer-events-none absolute inset-0" style={{ zIndex: 2900 }}>
      {bursts.map((b) => (
        <div key={b.id} className="absolute" style={{ left: b.x, top: b.y }}>
          <span
            className="absolute size-[90px] -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{ background: `radial-gradient(circle, ${b.color}cc 0%, ${b.color}44 40%, transparent 70%)`, animation: "fx-burst 0.9s ease-out forwards" }}
          />
          {b.text && (
            <span className="title absolute -translate-x-1/2 text-[34px] whitespace-nowrap drop-shadow-[0_2px_3px_#000]" style={{ color: b.color, animation: "rise-fade 1.2s ease-out forwards", top: -40 }}>
              {b.text}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

const overlay = "absolute inset-0 flex flex-col items-center justify-center";
const fade = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.6 } };

/** Présentation d'une épreuve (titre, lieu, règles). */
export function GameIntro({ game, art }: { game: string; art?: ReactNode }) {
  if (!isTournamentGame(game)) return null;
  const info = GAME_INFO[game];
  return (
    <motion.div {...fade} className={overlay} style={{ zIndex: 4000, background: "radial-gradient(ellipse 70% 65% at 50% 48%, rgb(12 9 7 / 0.8), rgb(6 4 3 / 0.96))" }} data-game-intro={game}>
      <motion.p initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="smallcaps text-[30px] text-gold-400">
        {NUMBER_WORDS[info.number]} épreuve · {info.place}
      </motion.p>
      <motion.h1 initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.5, duration: 0.9, ease: [0.22, 1, 0.36, 1] }} className="title text-gilded text-[112px] leading-none">
        {info.title}
      </motion.h1>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1 }} className="mt-3 text-[34px] text-ivory-50 italic">
        {info.tagline}
      </motion.p>
      {art && (
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 1.2 }} className="mt-6">
          {art}
        </motion.div>
      )}
      <div className="mt-8 grid max-w-[1300px] grid-cols-2 gap-x-10 gap-y-3">
        {info.rules.map((r, i) => (
          <motion.p key={r} initial={{ x: -30, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 1.4 + i * 0.25 }} className="dark-wood gilded rounded-[3px] px-5 py-2 text-[27px] text-ivory-50">
            <span className="mr-3 font-serif text-gold-300">✦</span>
            {r}
          </motion.p>
        ))}
      </div>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.6 }} className="mt-7 text-[25px] text-ivory-200">
        Sur ton téléphone : {info.controls}
      </motion.p>
    </motion.div>
  );
}

export function GameCountdown({ remaining, stageMs, label }: { remaining: number; stageMs: number; label: string }) {
  const n = countdownDigit(remaining, stageMs);
  const last = useRef(0);
  useEffect(() => {
    if (n !== last.current) {
      last.current = n;
      sfx.tick();
    }
  }, [n]);
  return (
    <motion.div {...fade} className={overlay} style={{ zIndex: 4000, background: "radial-gradient(ellipse 50% 45% at 50% 50%, rgb(0 0 0 / 0.55), transparent)" }}>
      <p className="smallcaps text-[34px] text-gold-300 drop-shadow-[0_2px_3px_#000]">{label}</p>
      <p key={n} className="title text-gilded text-[300px] leading-none drop-shadow-[0_10px_20px_#000]" style={{ animation: "count-pop 1s ease-out forwards" }} data-countdown={n}>
        {n}
      </p>
    </motion.div>
  );
}

export function GoBanner({ text }: { text: string }) {
  useEffect(() => sfx.tick(true), []);
  return (
    <motion.div initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ delay: 0.9, duration: 0.6 }} className={`${overlay} pointer-events-none`} style={{ zIndex: 3900 }}>
      <motion.p initial={{ scale: 3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.35, ease: "easeOut" }} className="title text-gilded text-[200px] leading-none drop-shadow-[0_10px_24px_#000]">
        {text}
      </motion.p>
    </motion.div>
  );
}

/** Résultats d'une épreuve : classement, résumé de chacun, points gagnés et Coupe des maisons. */
export function GameResults({ snapshot }: { snapshot: TournamentSnapshot }) {
  const ranked = useMemo(() => [...snapshot.players].sort((a, b) => (a.place || 99) - (b.place || 99) || a.order - b.order), [snapshot.players]);
  const houses = HOUSE_IDS.filter((h) => snapshot.players.some((p) => p.house === h));
  const small = ranked.length > 8;
  const title = isTournamentGame(snapshot.game) ? GAME_INFO[snapshot.game].title : "";
  const winner = snapshot.players.find((p) => p.id === snapshot.winnerId);
  useEffect(() => sfx.victory(), []);
  return (
    <motion.div {...fade} className={overlay} style={{ zIndex: 4000, background: "rgb(8 6 4 / 0.92)" }} data-game-results={snapshot.game}>
      <p className="smallcaps text-[26px] text-gold-400">Résultats · {title}</p>
      <h2 className="title text-gilded text-[70px] leading-none" data-winner={winner?.nickname ?? ""}>
        {winner ? `${winner.nickname} l'emporte !` : "Épreuve terminée"}
      </h2>
      <Divider className="mt-2 mb-4 w-[480px]" />
      <div className="flex items-start gap-[36px]">
        <ol className="parchment w-[900px] rounded-[2px] px-6 py-2" data-results>
          {ranked.map((p, i) => {
            const house = isHouseId(p.house) ? HOUSES[p.house] : null;
            return (
              <motion.li
                key={p.id}
                initial={{ x: -40, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                transition={{ delay: 0.2 + i * 0.1 }}
                className={`flex items-center gap-3 border-b border-ink/15 ${small ? "py-[2px]" : "py-1.5"} last:border-0`}
                data-place={p.place}
                data-points={p.gamePoints}
                data-name={p.nickname}
              >
                <span className={`w-[52px] text-center font-serif ${small ? "text-[26px]" : "text-[34px]"} font-semibold text-burgundy-700`}>{p.place ? ordinal(p.place) : "–"}</span>
                <Medallion player={p} size={small ? 36 : 46} ring={house?.primary} />
                <span className={`w-[220px] truncate ${small ? "text-[23px]" : "text-[28px]"} font-semibold text-ink`}>{p.nickname}</span>
                <span className={`min-w-0 flex-1 truncate ${small ? "text-[17px]" : "text-[20px]"} text-ink-soft italic`}>{p.summary}</span>
                <span className={`w-[96px] text-right font-serif ${small ? "text-[26px]" : "text-[32px]"} font-semibold text-ink`}>+{p.gamePoints}</span>
              </motion.li>
            );
          })}
        </ol>
        <div className="flex w-[440px] flex-col gap-3">
          <p className="smallcaps text-center text-[24px] text-gold-400">Coupe des Quatre Maisons</p>
          {houses.map((h, i) => {
            const gained = housePointsFrom(snapshot.players.filter((p) => p.house === h).map((p) => p.gamePoints));
            return (
              <motion.div key={h} initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 1 + i * 0.25 }} className="dark-wood gilded flex items-center gap-4 rounded-[3px] px-4 py-2" data-house-points={h}>
                <HouseCrest house={h} showName={false} className="w-[56px]" />
                <div className="flex-1">
                  <p className="title text-[32px] leading-none" style={{ color: houseAccent(h) }}>
                    {HOUSES[h].name}
                  </p>
                  <p className="text-[19px] text-ivory-200 italic">+{gained} points</p>
                </div>
                <p className="font-serif text-[44px] font-semibold text-ivory-50">{snapshot.housePoints[h] ?? 0}</p>
              </motion.div>
            );
          })}
          <p className="mt-1 text-center text-[18px] text-ivory-200/80 italic">Points de maison : moyenne des points de ses sorciers.</p>
        </div>
      </div>
    </motion.div>
  );
}

export function PauseVeil({ text }: { text: string }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0b0806]/80" style={{ zIndex: 4500 }}>
      <p className="title text-gilded text-[120px]">Pause</p>
      <Divider className="mt-2 w-[420px]" />
      <p className="mt-4 text-[34px] text-ivory-200 italic">{text}</p>
    </div>
  );
}

/** Habillage commun : présentation, compte à rebours, signal de départ, résultats, pause. */
export function GameChrome({
  snapshot,
  remaining,
  goText,
  countdownLabel,
  pauseText,
  introArt,
}: {
  snapshot: TournamentSnapshot;
  remaining: number;
  goText: string;
  countdownLabel: string;
  pauseText: string;
  introArt?: ReactNode;
}) {
  const stage = snapshot.stage;
  return (
    <>
      <AnimatePresence mode="wait">
        {stage === "intro" && <GameIntro key="intro" game={snapshot.game} art={introArt} />}
        {stage === "countdown" && <GameCountdown key="countdown" remaining={remaining} stageMs={snapshot.stageMs} label={countdownLabel} />}
        {stage === "play" && <GoBanner key="go" text={goText} />}
        {stage === "results" && <GameResults key="results" snapshot={snapshot} />}
      </AnimatePresence>
      {snapshot.paused && <PauseVeil text={pauseText} />}
    </>
  );
}

/** Horloge de l'épreuve, en haut au centre. */
export function GameClock({ remaining, sub }: { remaining: number; sub?: ReactNode }) {
  return (
    <div className="absolute top-[10px] left-1/2 -translate-x-1/2 text-center" style={{ zIndex: 3000 }}>
      <p className="dark-wood gilded rounded-[2px] px-5 py-0.5 font-serif text-[32px] font-semibold text-ivory-50 tabular-nums" data-game-clock>
        {formatClock(remaining)}
      </p>
      {sub && <p className="smallcaps mt-1 text-[18px] text-gold-300 drop-shadow-[0_2px_2px_#000]">{sub}</p>}
    </div>
  );
}

/** Classement en direct, sur le côté de l'écran. */
export function LiveBoard({ rows, title, side = "right" }: { rows: { player: PlayerView; value: ReactNode; done?: boolean }[]; title: string; side?: "left" | "right" }) {
  const small = rows.length > 8;
  return (
    <div className={`absolute top-[80px] ${side === "right" ? "right-[12px]" : "left-[12px]"} w-[230px]`} style={{ zIndex: 3000 }} data-live-board>
      <p className="smallcaps mb-1 text-center text-[17px] text-gold-300 drop-shadow-[0_2px_2px_#000]">{title}</p>
      <div className="flex flex-col gap-[3px]">
        {rows.map((r, i) => (
          <div key={r.player.id} className={`dark-wood flex items-center gap-2 rounded-[2px] border border-gold-600/40 px-2 ${small ? "py-[1px]" : "py-[3px]"} ${r.done ? "ring-1 ring-gold-300" : ""}`} style={{ borderLeft: `4px solid ${isHouseId(r.player.house) ? HOUSES[r.player.house].primary : "#555"}` }}>
            <span className="w-5 text-center font-serif text-[17px] text-gold-300">{i + 1}</span>
            <Medallion player={r.player} size={small ? 24 : 30} />
            <span className="min-w-0 flex-1 truncate text-[16px] font-semibold text-ivory-50">{r.player.nickname}</span>
            <span className="text-[16px] font-semibold text-ivory-50 tabular-nums">{r.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
