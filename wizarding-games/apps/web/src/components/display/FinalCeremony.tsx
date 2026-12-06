"use client";

import { GAME_INFO, HOUSE_IDS, HOUSES, TOURNAMENT_GAMES, isHouseId, parseHistory, type HouseId, type PlayerView } from "@wg/shared";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useRef } from "react";
import { Avatar, avatarFromPlayer } from "@/components/art/Avatar";
import { HouseCrest } from "@/components/art/HouseCrest";
import { houseAccent } from "@/components/art/color";
import { Medallion, ordinal } from "@/components/games/common";
import { HouseBanner } from "@/components/scene/HouseBanner";
import { Divider } from "@/components/ui/Ornaments";
import { sfx } from "@/lib/audio/sfx";
import type { TournamentConnection, TournamentSnapshot } from "@/lib/net/connection";
import { useCountdown } from "@/lib/net/useCountdown";

interface Standing {
  house: HouseId;
  points: number;
  place: number;
}

/** Classement final des maisons présentes (égalités partagées). */
function standings(snapshot: TournamentSnapshot): Standing[] {
  const list = HOUSE_IDS.filter((h) => snapshot.players.some((p) => p.house === h))
    .map((house) => ({ house, points: snapshot.housePoints[house] ?? 0, place: 0 }))
    .sort((a, b) => b.points - a.points);
  list.forEach((s, i) => (s.place = i > 0 && list[i - 1]!.points === s.points ? list[i - 1]!.place : i + 1));
  return list;
}

/** Classement individuel par score total. */
function champions(players: PlayerView[]): (PlayerView & { rank: number })[] {
  const list = [...players].sort((a, b) => b.score - a.score || a.order - b.order);
  const out: (PlayerView & { rank: number })[] = [];
  list.forEach((p, i) => out.push({ ...p, rank: i > 0 && list[i - 1]!.score === p.score ? out[i - 1]!.rank : i + 1 }));
  return out;
}

/** Meilleure performance de chaque épreuve (vainqueur et points). */
function bestPerGame(snapshot: TournamentSnapshot) {
  return TOURNAMENT_GAMES.map((game) => {
    const id = snapshot.gameWinners[game];
    const p = snapshot.players.find((x) => x.id === id);
    return { game, player: p ?? null, points: p ? (parseHistory(p.history)[game] ?? 0) : 0 };
  });
}

const fade = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.8 } };

/**
 * Cérémonie finale dans la Grande Salle : les maisons sont révélées une à une, de la dernière à la
 * première ; la bannière gagnante s'illumine, le trophée apparaît ; puis les champions et les
 * meilleures performances. Le rythme est celui fixé par le serveur (mêmes étapes sur tous les écrans).
 */
export function FinalCeremony({ snapshot, connection }: { snapshot: TournamentSnapshot; connection: TournamentConnection | null }) {
  const remaining = useCountdown(connection, snapshot.phaseEndsAt, snapshot.paused, snapshot.pausedRemainingMs, 200);
  const table = useMemo(() => standings(snapshot), [snapshot]);
  const stage = snapshot.stage;
  useEffect(() => {
    sfx.setAmbience(true);
    return () => sfx.setAmbience(false);
  }, []);
  useEffect(() => {
    if (stage === "trophy") sfx.victory();
    if (stage === "champions") sfx.chime();
  }, [stage]);
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: "radial-gradient(ellipse 80% 70% at 50% 30%, #2a1d12, #0b0806 80%)" }} data-final={stage}>
      <Candles />
      <AnimatePresence mode="wait">
        {stage === "houses" && <HouseReveal key="houses" table={table} elapsed={Math.max(0, snapshot.stageMs - remaining)} stageMs={snapshot.stageMs} />}
        {stage === "trophy" && <Trophy key="trophy" table={table} />}
        {stage === "champions" && <Champions key="champions" snapshot={snapshot} />}
        {stage === "end" && <Palmares key="end" snapshot={snapshot} table={table} />}
      </AnimatePresence>
      {snapshot.paused && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/70" style={{ zIndex: 4500 }}>
          <p className="title text-gilded text-[110px]">Pause</p>
        </div>
      )}
    </div>
  );
}

/** Bougies flottantes du plafond enchanté. */
function Candles() {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 h-[260px]">
      {Array.from({ length: 22 }, (_, i) => (
        <span key={i} className="absolute block" style={{ left: `${(i * 4.6 + 2) % 100}%`, top: 20 + ((i * 37) % 160), animation: `float ${4 + (i % 5)}s ease-in-out ${i * 0.3}s infinite` }}>
          <span className="block h-[34px] w-[8px] rounded-[2px] bg-[#efe4c8]" />
          <span className="absolute -top-[12px] left-1/2 block h-[12px] w-[6px] -translate-x-1/2 rounded-full bg-[#ffcf6a]" style={{ boxShadow: "0 0 14px 6px rgb(255 190 90 / 0.55)", animation: "flicker 1.2s ease-in-out infinite" }} />
        </span>
      ))}
    </div>
  );
}

/** Les maisons dévoilées une à une, de la dernière à la première. */
function HouseReveal({ table, elapsed, stageMs }: { table: Standing[]; elapsed: number; stageMs: number }) {
  const slot = stageMs / (table.length + 1);
  // Nombre de maisons déjà dévoilées (en partant de la dernière).
  const revealed = Math.min(table.length, Math.floor(elapsed / Math.max(1, slot)));
  const last = useRef(0);
  useEffect(() => {
    if (revealed > last.current) {
      last.current = revealed;
      if (revealed === table.length) sfx.victory();
      else sfx.tick(true);
    }
  }, [revealed, table.length]);
  const order = [...table].sort((a, b) => HOUSE_IDS.indexOf(a.house) - HOUSE_IDS.indexOf(b.house));
  return (
    <motion.div {...fade} className="absolute inset-0 flex flex-col items-center pt-[60px]">
      <p className="smallcaps text-[30px] text-gold-400">Cérémonie de clôture</p>
      <h1 className="title text-gilded text-[90px] leading-none">La Coupe des Quatre Maisons</h1>
      <p className="mt-3 text-[30px] text-ivory-200 italic">{revealed < table.length ? "Le classement est révélé… de la dernière à la première maison." : "Et la Coupe revient à…"}</p>
      <div className="mt-8 flex items-end gap-[60px]">
        {order.map((s) => {
          const shownAt = table.length - table.indexOf(s); // 1 = dévoilée en premier (la dernière)
          const shown = revealed >= shownAt;
          const winner = shown && s.place === 1 && revealed === table.length;
          return (
            <div key={s.house} className="flex flex-col items-center" data-final-house={s.house} data-revealed={shown ? s.place : 0}>
              <div className="relative h-[380px]" style={{ filter: winner ? "drop-shadow(0 0 40px rgb(255 214 120 / 0.9)) brightness(1.15)" : shown ? undefined : "brightness(0.45) saturate(0.4)", transition: "filter 1s" }}>
                <HouseBanner house={s.house} className="h-full" />
              </div>
              <div className="mt-3 h-[110px] text-center">
                {shown ? (
                  <motion.div initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 140 }}>
                    <p className="title text-[44px] leading-none" style={{ color: houseAccent(s.house) }}>
                      {ordinal(s.place)}
                    </p>
                    <p className="font-serif text-[46px] font-semibold text-ivory-50">{s.points} pts</p>
                  </motion.div>
                ) : (
                  <p className="title text-[60px] text-ivory-200/40">?</p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}

function Confetti({ colors }: { colors: string[] }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: 90 }, (_, i) => ({
        left: (i * 17.3) % 100,
        delay: (i % 15) * 0.25,
        dur: 3.5 + (i % 7) * 0.4,
        dx: ((i % 9) - 4) * 30,
        rot: 360 + (i % 5) * 180,
        color: colors[i % colors.length]!,
        w: 8 + (i % 3) * 4,
      })),
    [colors],
  );
  return (
    <div className="pointer-events-none absolute inset-0" style={{ zIndex: 50 }}>
      {pieces.map((p, i) => (
        <span
          key={i}
          className="absolute top-0 block"
          style={{ left: `${p.left}%`, width: p.w, height: p.w * 1.6, background: p.color, animation: `confetti-fall ${p.dur}s linear ${p.delay}s infinite`, ["--dx" as string]: `${p.dx}px`, ["--rot" as string]: `${p.rot}deg` }}
        />
      ))}
    </div>
  );
}

/** Coupe dessinée (or martelé, anses, gravure). */
function TrophyArt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 260" className={className} aria-label="Le trophée du tournoi">
      <defs>
        <linearGradient id="tr-gold" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#8a6418" />
          <stop offset="0.35" stopColor="#ffe9a8" />
          <stop offset="0.6" stopColor="#e2b443" />
          <stop offset="1" stopColor="#7a5410" />
        </linearGradient>
      </defs>
      <path d="M40 20 H160 Q160 120 100 140 Q40 120 40 20 Z" fill="url(#tr-gold)" stroke="#5a3e0c" strokeWidth="3" />
      <path d="M40 34 Q6 34 10 66 Q14 96 52 104" fill="none" stroke="url(#tr-gold)" strokeWidth="10" />
      <path d="M160 34 Q194 34 190 66 Q186 96 148 104" fill="none" stroke="url(#tr-gold)" strokeWidth="10" />
      <rect x="88" y="138" width="24" height="50" fill="url(#tr-gold)" />
      <path d="M58 188 H142 L152 222 H48 Z" fill="url(#tr-gold)" stroke="#5a3e0c" strokeWidth="3" />
      <rect x="40" y="222" width="120" height="24" rx="3" fill="#3b2a18" stroke="#c9a45c" strokeWidth="2" />
      <path d="M100 46 L108 66 L130 66 L112 80 L119 101 L100 88 L81 101 L88 80 L70 66 L92 66 Z" fill="#fff3c4" opacity="0.8" />
      <ellipse cx="74" cy="56" rx="8" ry="26" fill="#fff" opacity="0.25" />
    </svg>
  );
}

function Trophy({ table }: { table: Standing[] }) {
  const winners = table.filter((s) => s.place === 1);
  const w = winners[0]!;
  const colors = winners.flatMap((s) => [HOUSES[s.house].primary, HOUSES[s.house].secondary, "#ffe28a"]);
  return (
    <motion.div {...fade} className="absolute inset-0 flex flex-col items-center justify-center" style={{ background: `radial-gradient(ellipse 50% 60% at 50% 45%, ${HOUSES[w.house].primary}aa, transparent 75%)` }} data-trophy={winners.map((s) => s.house).join(",")}>
      <Confetti colors={colors} />
      <div className="relative flex items-end gap-[70px]">
        {winners.map((s) => (
          <div key={s.house} className="h-[360px]" style={{ filter: "drop-shadow(0 0 50px rgb(255 214 120 / 0.9))" }}>
            <HouseBanner house={s.house} highlight className="h-full" />
          </div>
        ))}
        <div style={{ animation: "trophy-rise 1.6s cubic-bezier(0.22, 1, 0.36, 1) both" }}>
          <div className="absolute inset-[-90px] rounded-full bg-[radial-gradient(circle,rgb(255_230_160/0.5),transparent_65%)]" style={{ animation: "light-shaft 2s ease-in-out infinite" }} />
          <TrophyArt className="relative w-[300px]" />
        </div>
      </div>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2 }} className="smallcaps mt-6 text-[34px] text-gold-300">
        {winners.length > 1 ? "Ex æquo, la Coupe revient à" : "La Coupe des Quatre Maisons revient à"}
      </motion.p>
      <motion.h2 initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 1.5, type: "spring", stiffness: 110 }} className="title text-gilded text-[130px] leading-none" data-winning-house={w.house}>
        {winners.map((s) => HOUSES[s.house].name).join(" et ")}
      </motion.h2>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2 }} className="mt-2 text-[36px] text-ivory-50 italic">
        avec {w.points} points
      </motion.p>
    </motion.div>
  );
}

function Podium({ p, height, delay }: { p: PlayerView & { rank: number }; height: number; delay: number }) {
  const { characterName, ...art } = avatarFromPlayer(p);
  const house = isHouseId(p.house) ? HOUSES[p.house] : null;
  return (
    <motion.div initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay, duration: 0.8 }} className="flex w-[260px] flex-col items-center" data-podium={p.rank} data-name={p.nickname}>
      <Avatar {...art} variant="full" lumos={p.rank === 1} className="w-[200px] drop-shadow-[0_16px_24px_#000]" title={characterName || p.nickname} />
      <p className="title mt-1 truncate text-[40px] leading-none text-ivory-50">{p.nickname}</p>
      <p className="text-[22px] italic" style={{ color: house ? houseAccent(house.id) : "#e9c46a" }}>
        {house?.name}
      </p>
      <div className="dark-wood gilded mt-2 flex w-full flex-col items-center justify-start rounded-t-[4px] pt-3" style={{ height }}>
        <p className="title text-gilded text-[56px] leading-none">{ordinal(p.rank)}</p>
        <p className="font-serif text-[32px] font-semibold text-ivory-50">{p.score} pts</p>
      </div>
    </motion.div>
  );
}

function Champions({ snapshot }: { snapshot: TournamentSnapshot }) {
  const ranked = champions(snapshot.players);
  const [first, second, third] = ranked;
  const best = bestPerGame(snapshot);
  return (
    <motion.div {...fade} className="absolute inset-0 flex flex-col items-center pt-[50px]">
      <p className="smallcaps text-[30px] text-gold-400">Champions du tournoi</p>
      <Divider className="mt-1 mb-2 w-[480px]" />
      <div className="flex items-end gap-6">
        {second && <Podium p={second} height={150} delay={0.8} />}
        {first && <Podium p={first} height={210} delay={1.6} />}
        {third && <Podium p={third} height={110} delay={0.3} />}
      </div>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.4 }} className="mt-5 flex gap-3">
        {best.map((b) => (
          <BestCard key={b.game} {...b} />
        ))}
      </motion.div>
    </motion.div>
  );
}

function BestCard({ game, player, points }: { game: (typeof TOURNAMENT_GAMES)[number]; player: PlayerView | null; points: number }) {
  return (
    <div className="parchment flex w-[270px] items-center gap-2 rounded-[2px] px-3 py-2" data-best={game}>
      {player && <Medallion player={player} size={44} />}
      <div className="min-w-0">
        <p className="smallcaps truncate text-[14px] text-burgundy-700">{GAME_INFO[game].title}</p>
        <p className="truncate text-[21px] font-semibold text-ink">{player?.nickname ?? "—"}</p>
        <p className="text-[16px] text-ink-soft italic">{player ? `${points} points` : ""}</p>
      </div>
    </div>
  );
}

/** Palmarès qui reste à l'écran : maisons, classement individuel, meilleures performances. */
function Palmares({ snapshot, table }: { snapshot: TournamentSnapshot; table: Standing[] }) {
  const ranked = champions(snapshot.players);
  const best = bestPerGame(snapshot);
  const small = ranked.length > 8;
  return (
    <motion.div {...fade} className="absolute inset-0 flex flex-col items-center pt-[40px]" data-palmares>
      <h1 className="title text-gilded text-[74px] leading-none">Palmarès du tournoi</h1>
      <Divider className="mt-2 mb-4 w-[520px]" />
      <div className="flex items-start gap-8">
        <div className="flex w-[420px] flex-col gap-2">
          {table.map((s) => (
            <div key={s.house} className={`dark-wood flex items-center gap-3 rounded-[3px] border px-4 py-2 ${s.place === 1 ? "border-gold-300 shadow-[0_0_24px_rgb(255_214_120/0.5)]" : "border-gold-600/40"}`}>
              <span className="title w-[56px] text-[34px] text-gold-300">{ordinal(s.place)}</span>
              <HouseCrest house={s.house} showName={false} className="w-[52px]" />
              <span className="title flex-1 text-[30px]" style={{ color: houseAccent(s.house) }}>
                {HOUSES[s.house].name}
              </span>
              <span className="font-serif text-[36px] font-semibold text-ivory-50">{s.points}</span>
            </div>
          ))}
        </div>
        <ol className="parchment w-[640px] rounded-[2px] px-5 py-2">
          {ranked.map((p) => {
            const h = parseHistory(p.history);
            const bestGame = TOURNAMENT_GAMES.reduce((a, g) => ((h[g] ?? -1) > (h[a] ?? -1) ? g : a), TOURNAMENT_GAMES[0]);
            return (
              <li key={p.id} className={`flex items-center gap-3 border-b border-ink/15 ${small ? "py-[1px]" : "py-1"} last:border-0`} data-rank={p.rank}>
                <span className={`w-[48px] text-center font-serif ${small ? "text-[22px]" : "text-[28px]"} font-semibold text-burgundy-700`}>{ordinal(p.rank)}</span>
                <Medallion player={p} size={small ? 30 : 38} />
                <span className={`w-[170px] truncate ${small ? "text-[20px]" : "text-[24px]"} font-semibold text-ink`}>{p.nickname}</span>
                <span className="min-w-0 flex-1 truncate text-[16px] text-ink-soft italic">meilleur : {GAME_INFO[bestGame].title.replace(/^(Le|La) /, "")}</span>
                <span className={`w-[80px] text-right font-serif ${small ? "text-[22px]" : "text-[28px]"} font-semibold text-ink`}>{p.score}</span>
              </li>
            );
          })}
        </ol>
      </div>
      <div className="mt-4 flex gap-3">
        {best.map((b) => (
          <BestCard key={b.game} {...b} />
        ))}
      </div>
      <p className="mt-4 text-[24px] text-ivory-200 italic">Merci d&apos;avoir joué ! L&apos;hôte peut lancer un nouveau tournoi.</p>
    </motion.div>
  );
}
