"use client";

import {
  ARENA,
  CHARACTERS_BY_ID,
  DUEL_HP,
  DUEL_SPELLS,
  DUEL_SPELL_IDS,
  HOUSE_IDS,
  HOUSES,
  KO_BONUS,
  countdownDigit,
  housePointsFrom,
  isHouseId,
  type FxMessage,
  type PlayerView,
} from "@wg/shared";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { Avatar, avatarFromPlayer } from "@/components/art/Avatar";
import { HouseCrest } from "@/components/art/HouseCrest";
import { houseAccent } from "@/components/art/color";
import { Divider } from "@/components/ui/Ornaments";
import { sfx } from "@/lib/audio/sfx";
import type { TournamentConnection, TournamentSnapshot } from "@/lib/net/connection";
import { useCountdown } from "@/lib/net/useCountdown";
import { ArenaPillar, ArenaScene } from "./ArenaScene";
import { DuelFxCanvas } from "./DuelFxCanvas";
import { DuelSpellIcon } from "./DuelSpellIcon";
import { DuelWizards } from "./DuelWizards";

const name = (players: PlayerView[], id: string) => players.find((p) => p.id === id)?.nickname ?? "un sorcier";

/** Le Duel de sorciers sur le grand écran. Tout ce qui s'y passe est dicté par le serveur. */
export function DuelScreen({ snapshot, connection }: { snapshot: TournamentSnapshot; connection: TournamentConnection | null }) {
  const stage = snapshot.stage;
  const players = snapshot.players;
  const shakeRef = useRef<HTMLDivElement>(null);
  const remaining = useCountdown(connection, snapshot.phaseEndsAt, snapshot.paused, snapshot.pausedRemainingMs, 100);
  const frozenAt = snapshot.paused ? snapshot.pausedAt : 0;

  // Ambiance sonore tant que le duel est à l'écran.
  useEffect(() => {
    sfx.setAmbience(true);
    return () => sfx.setAmbience(false);
  }, []);
  useEffect(() => {
    if (stage === "arena" || stage === "roster") sfx.chime();
    if (stage === "victory") sfx.victory();
  }, [stage]);

  // Fil des éliminations.
  const [feed, setFeed] = useState<{ id: number; text: string }[]>([]);
  const playersRef = useRef(players);
  playersRef.current = players;
  useEffect(() => {
    if (!connection) return;
    let n = 0;
    return connection.onFx((list: FxMessage[]) => {
      const kos = list.filter((f): f is Extract<FxMessage, { k: "ko" }> => f.k === "ko");
      if (!kos.length) return;
      const ps = playersRef.current;
      setFeed((f) => [
        ...f.slice(-4),
        ...kos.map((k) => ({ id: ++n, text: k.by ? `${name(ps, k.by)} a éliminé ${name(ps, k.target)}` : `${name(ps, k.target)} quitte le duel` })),
      ]);
    });
  }, [connection]);
  useEffect(() => {
    if (stage !== "fight") setFeed([]);
  }, [stage]);

  const showArena = stage === "countdown" || stage === "fight" || stage === "victory" || stage === "roster" || stage === "arena";
  const alive = players.filter((p) => !p.out).length;

  return (
    <div ref={shakeRef} className="absolute inset-0" data-duel-stage={stage}>
      <ArenaScene />
      {showArena && (
        <>
          {ARENA.pillars.map((c, i) => (
            <ArenaPillar key={i} {...c} />
          ))}
          <DuelWizards players={players} connection={connection} frozenAt={frozenAt} />
          <DuelFxCanvas projectiles={snapshot.projectiles} connection={connection} frozenAt={frozenAt} shakeTarget={shakeRef} />
        </>
      )}

      {(stage === "fight" || stage === "countdown") && <Hud players={players} />}
      {stage === "fight" && (
        <div className="absolute top-[108px] left-1/2 -translate-x-1/2 text-center" style={{ zIndex: 3000 }}>
          <p className="dark-wood gilded rounded-[2px] px-5 py-0.5 font-serif text-[30px] font-semibold text-ivory-50 tabular-nums" data-fight-clock>
            {formatClock(remaining)}
          </p>
          <p className="smallcaps mt-1 text-[18px] text-gold-300 drop-shadow-[0_2px_2px_#000]">
            {alive} sorcier{alive > 1 ? "s" : ""} en lice
          </p>
        </div>
      )}
      {stage === "fight" && (
        <div className="absolute right-[24px] bottom-[24px] flex w-[420px] flex-col items-end gap-2" style={{ zIndex: 3000 }}>
          {feed.map((f) => (
            <p key={f.id} className="dark-wood rounded-[2px] border-l-4 border-burgundy-600 px-4 py-1.5 text-[22px] text-ivory-50 italic shadow-[0_4px_10px_rgb(0_0_0/0.6)]" style={{ animation: "feed-in 0.4s ease-out" }}>
              {f.text}
            </p>
          ))}
        </div>
      )}

      <AnimatePresence mode="wait">
        {stage === "arena" && <ArenaIntro key="arena" />}
        {stage === "roster" && <Roster key="roster" players={players} />}
        {stage === "countdown" && <Countdown key="countdown" remaining={remaining} stageMs={snapshot.stageMs} />}
        {stage === "fight" && <FightStart key="fight" />}
        {stage === "victory" && <Victory key="victory" snapshot={snapshot} />}
        {stage === "scores" && <Scores key="scores" snapshot={snapshot} />}
      </AnimatePresence>

      {snapshot.paused && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0b0806]/80" style={{ zIndex: 4500 }}>
          <p className="title text-gilded text-[120px]">Pause</p>
          <Divider className="mt-2 w-[420px]" />
          <p className="mt-4 text-[34px] text-ivory-200 italic">Les sorts restent suspendus dans les airs…</p>
        </div>
      )}
    </div>
  );
}

function formatClock(ms: number): string {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Bandeau des duellistes : portrait, nom, maison, points de vie. */
function Hud({ players }: { players: PlayerView[] }) {
  const w = Math.min(124, Math.floor(1520 / Math.max(1, players.length)) - 6);
  return (
    <div className="absolute inset-x-0 top-[10px] flex justify-center gap-[6px]" style={{ zIndex: 3000 }}>
      {players.map((p) => {
        const { characterName: _c, ...art } = avatarFromPlayer(p);
        const house = isHouseId(p.house) ? HOUSES[p.house] : null;
        const ratio = p.hp / DUEL_HP;
        const color = ratio > 0.6 ? "#7fc46a" : ratio > 0.3 ? "#e0b44a" : "#e0573c";
        return (
          <div
            key={p.id}
            className={`dark-wood relative flex flex-col items-center rounded-[2px] border border-gold-600/50 px-1 pt-1 pb-1.5 shadow-[0_4px_10px_rgb(0_0_0/0.7)] transition-[filter,opacity] duration-500 ${p.out ? "opacity-55 grayscale" : ""}`}
            style={{ width: w, borderTop: `4px solid ${house?.primary ?? "#4a3210"}` }}
            data-hud={p.nickname}
            data-hp={p.hp}
          >
            <div className="flex w-full items-center gap-1.5">
              <div className="size-[34px] shrink-0 overflow-hidden rounded-full border border-gold-500/70" style={{ background: house?.primary ?? "#2a2018" }}>
                <Avatar {...art} framing="face" className="size-full" />
              </div>
              <span className="min-w-0 flex-1 truncate text-[15px] leading-tight font-semibold text-ivory-50">{p.nickname}</span>
            </div>
            <div className="mt-1 h-[8px] w-full rounded-[1px] bg-black/70">
              <div className="h-full rounded-[1px] transition-[width] duration-300" style={{ width: `${ratio * 100}%`, background: color }} />
            </div>
            {p.out && <span className="absolute top-[2px] left-[6px] flex size-[34px] items-center justify-center text-[30px] leading-none text-burgundy-600 drop-shadow-[0_1px_1px_#000]">✕</span>}
          </div>
        );
      })}
    </div>
  );
}

const overlay = "absolute inset-0 flex flex-col items-center justify-center";
const fade = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.6 } };

function ArenaIntro() {
  return (
    <motion.div {...fade} className={overlay} style={{ zIndex: 4000, background: "radial-gradient(ellipse 70% 65% at 50% 48%, rgb(12 9 7 / 0.78), rgb(6 4 3 / 0.95))" }}>
      <motion.p initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="smallcaps text-[30px] text-gold-400">
        Première épreuve
      </motion.p>
      <motion.h1 initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.5, duration: 0.9, ease: [0.22, 1, 0.36, 1] }} className="title text-gilded text-[128px] leading-none">
        Le Duel de sorciers
      </motion.h1>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.1 }} className="mt-4 max-w-[1150px] text-center text-[34px] text-ivory-50 italic">
        Chacun pour soi dans la salle de duel. Esquivez, protégez-vous, désarmez vos adversaires : le dernier sorcier debout l&apos;emporte.
      </motion.p>
      <div className="mt-10 flex gap-8">
        {DUEL_SPELL_IDS.map((s, i) => {
          const info = DUEL_SPELLS[s];
          return (
            <motion.div key={s} initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 1.5 + i * 0.2 }} className="dark-wood gilded flex w-[250px] flex-col items-center rounded-[3px] px-4 py-4 text-center">
              <DuelSpellIcon spell={s} color={info.color} className="size-16" />
              <p className="title mt-2 text-[34px]" style={{ color: info.color }}>
                {info.incantation}
              </p>
              <p className="text-[21px] leading-snug text-ivory-200 italic">{info.effect}</p>
            </motion.div>
          );
        })}
      </div>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.6 }} className="mt-8 text-[26px] text-ivory-200">
        {DUEL_HP} points de vie chacun · le joystick déplace et vise · +{KO_BONUS} points par sorcier éliminé
      </motion.p>
    </motion.div>
  );
}

function Roster({ players }: { players: PlayerView[] }) {
  const ordered = [...players].sort((a, b) => HOUSE_IDS.indexOf(a.house as never) - HOUSE_IDS.indexOf(b.house as never) || a.order - b.order);
  const card = players.length > 8 ? 180 : players.length > 4 ? 210 : 250;
  return (
    <motion.div {...fade} className={overlay} style={{ zIndex: 4000, background: "rgb(8 6 4 / 0.93)" }}>
      <h2 className="title text-gilded text-[84px] leading-none">Les duellistes</h2>
      <Divider className="mt-3 mb-8 w-[520px]" />
      <div className="flex max-w-[1500px] flex-wrap justify-center gap-[22px]">
        {ordered.map((p, i) => {
          const { characterName, ...art } = avatarFromPlayer(p);
          const house = isHouseId(p.house) ? HOUSES[p.house] : null;
          return (
            <motion.div key={p.id} initial={{ y: 50, opacity: 0, rotateY: 70 }} animate={{ y: 0, opacity: 1, rotateY: 0 }} transition={{ delay: 0.2 + i * 0.12, duration: 0.6 }} className="flex flex-col items-center" style={{ width: card }} data-roster={p.nickname}>
              <div className="brass w-full rounded-t-full p-[5px]">
                <div className="relative overflow-hidden rounded-t-full" style={{ background: `radial-gradient(ellipse 80% 70% at 50% 35%, ${house?.primary ?? "#3a3020"} 0%, #1c130c 95%)` }}>
                  <Avatar {...art} className="w-full" />
                  {house && <HouseCrest house={house.id} showName={false} className="absolute right-1 bottom-1 w-[26%] drop-shadow-[0_2px_4px_#000]" />}
                </div>
              </div>
              <p className="dark-wood w-full border-x border-b border-gold-600/60 py-1 text-center text-[24px] leading-tight font-semibold text-ivory-50">{p.nickname}</p>
              <p className="mt-1 text-center text-[18px] leading-tight text-ivory-200 italic">
                {CHARACTERS_BY_ID.get(p.character)?.name ?? characterName}
                {house && (
                  <span className="block text-[16px] not-italic" style={{ color: houseAccent(house.id) }}>
                    {house.name}
                  </span>
                )}
              </p>
            </motion.div>
          );
        })}
      </div>
    </motion.div>
  );
}

function Countdown({ remaining, stageMs }: { remaining: number; stageMs: number }) {
  // Trois temps égaux sur la durée de l'étape publiée par le serveur : même chiffre que les téléphones.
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
      <p className="smallcaps text-[34px] text-gold-300 drop-shadow-[0_2px_3px_#000]">Baguettes en garde…</p>
      <p key={n} className="title text-gilded text-[300px] leading-none drop-shadow-[0_10px_20px_#000]" style={{ animation: "count-pop 1s ease-out forwards" }} data-countdown={n}>
        {n}
      </p>
    </motion.div>
  );
}

function FightStart() {
  useEffect(() => sfx.tick(true), []);
  return (
    <motion.div initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ delay: 0.9, duration: 0.6 }} className={`${overlay} pointer-events-none`} style={{ zIndex: 3900 }}>
      <motion.p initial={{ scale: 3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.35, ease: "easeOut" }} className="title text-gilded text-[240px] leading-none drop-shadow-[0_10px_24px_#000]">
        Duel !
      </motion.p>
    </motion.div>
  );
}

function Victory({ snapshot }: { snapshot: TournamentSnapshot }) {
  const winner = snapshot.players.find((p) => p.id === snapshot.winnerId);
  if (!winner) return null;
  const { characterName, ...art } = avatarFromPlayer(winner);
  const house = isHouseId(winner.house) ? HOUSES[winner.house] : null;
  const accent = house ? houseAccent(house.id) : "#e9c46a";
  const survivors = snapshot.players.filter((p) => !p.out).length;
  return (
    <motion.div {...fade} className={overlay} style={{ zIndex: 4000, background: `radial-gradient(ellipse 40% 60% at 50% 45%, ${house?.primary ?? "#5a4320"}88, rgb(6 4 3 / 0.95) 75%)` }} data-winner={winner.nickname}>
      <motion.div initial={{ y: 80, opacity: 0, scale: 0.8 }} animate={{ y: 0, opacity: 1, scale: 1 }} transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }} className="relative w-[300px]">
        <div className="absolute inset-[-80px] rounded-full bg-[radial-gradient(circle,rgb(255_230_160/0.35),transparent_65%)]" style={{ animation: "light-shaft 2s ease-in-out infinite" }} />
        <Avatar {...art} variant="full" lumos className="relative w-full drop-shadow-[0_20px_30px_#000]" title={characterName || winner.nickname} />
      </motion.div>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 }} className="smallcaps mt-2 text-[30px]" style={{ color: accent }}>
        {house ? `Pour ${house.name}` : "Vainqueur"}
      </motion.p>
      <motion.h2 initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 1, type: "spring", stiffness: 120 }} className="title text-gilded text-[110px] leading-none">
        {winner.nickname}
      </motion.h2>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.5 }} className="mt-3 text-[36px] text-ivory-50 italic">
        {winner.out
          ? "remporte le Duel de sorciers : derniers sorts échangés au même instant, plus de dégâts infligés !"
          : survivors <= 1
            ? "remporte le Duel de sorciers, dernier sorcier debout !"
            : `remporte le Duel de sorciers avec ${winner.hp} points de vie !`}
      </motion.p>
    </motion.div>
  );
}

function Scores({ snapshot }: { snapshot: TournamentSnapshot }) {
  const ranked = useMemo(() => [...snapshot.players].sort((a, b) => a.place - b.place || a.order - b.order), [snapshot.players]);
  const houses = HOUSE_IDS.filter((h) => snapshot.players.some((p) => p.house === h));
  const small = ranked.length > 8;
  return (
    <motion.div {...fade} className={overlay} style={{ zIndex: 4000, background: "rgb(8 6 4 / 0.9)" }}>
      <h2 className="title text-gilded text-[74px] leading-none">Résultats du duel</h2>
      <Divider className="mt-2 mb-5 w-[480px]" />
      <div className="flex items-start gap-[40px]">
        <ol className="parchment w-[820px] rounded-[2px] px-6 py-3" data-results>
          {ranked.map((p, i) => {
            const { characterName: _c, ...art } = avatarFromPlayer(p);
            const house = isHouseId(p.house) ? HOUSES[p.house] : null;
            return (
              <motion.li
                key={p.id}
                initial={{ x: -40, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                transition={{ delay: 0.2 + i * 0.12 }}
                className={`flex items-center gap-4 border-b border-ink/15 ${small ? "py-[3px]" : "py-2"} last:border-0`}
                data-place={p.place}
                data-points={p.gamePoints}
                data-name={p.nickname}
              >
                <span className={`w-[52px] text-center font-serif ${small ? "text-[28px]" : "text-[36px]"} font-semibold text-burgundy-700`}>{p.place === 1 ? "1er" : `${p.place}e`}</span>
                <span className={`${small ? "size-[38px]" : "size-[50px]"} shrink-0 overflow-hidden rounded-full border-2 border-ink/40`} style={{ background: house?.primary ?? "#555" }}>
                  <Avatar {...art} framing="face" className="size-full" />
                </span>
                <span className={`min-w-0 flex-1 truncate ${small ? "text-[24px]" : "text-[30px]"} font-semibold text-ink`}>{p.nickname}</span>
                <span className="w-[150px] text-[20px] text-ink-soft italic">{house?.name ?? ""}</span>
                <span className="w-[110px] text-right text-[20px] text-ink-soft">{p.kos} élim.</span>
                <span className={`w-[110px] text-right font-serif ${small ? "text-[28px]" : "text-[34px]"} font-semibold text-ink`}>+{p.gamePoints}</span>
              </motion.li>
            );
          })}
        </ol>
        <div className="flex w-[480px] flex-col gap-3">
          <p className="smallcaps text-center text-[24px] text-gold-400">Coupe des Quatre Maisons</p>
          {houses.map((h, i) => {
            const gained = housePointsFrom(snapshot.players.filter((p) => p.house === h).map((p) => p.gamePoints));
            return (
              <motion.div key={h} initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 1 + i * 0.25 }} className="dark-wood gilded flex items-center gap-4 rounded-[3px] px-4 py-2" data-house-points={h}>
                <HouseCrest house={h} showName={false} className="w-[60px]" />
                <div className="flex-1">
                  <p className="title text-[34px] leading-none" style={{ color: houseAccent(h) }}>
                    {HOUSES[h].name}
                  </p>
                  <p className="text-[19px] text-ivory-200 italic">+{gained} points pour ce duel</p>
                </div>
                <p className="font-serif text-[46px] font-semibold text-ivory-50">{snapshot.housePoints[h] ?? 0}</p>
              </motion.div>
            );
          })}
          <p className="mt-1 text-center text-[18px] text-ivory-200/80 italic">Points de maison : moyenne des points de ses sorciers.</p>
        </div>
      </div>
    </motion.div>
  );
}
