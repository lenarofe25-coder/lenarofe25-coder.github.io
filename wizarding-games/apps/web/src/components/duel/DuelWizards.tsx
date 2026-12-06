"use client";

import { DUEL_HP, DUEL_SPELLS, HOUSES, isDuelSpell, isHouseId, type PlayerView } from "@wg/shared";
import { memo, useEffect, useRef } from "react";
import { Avatar, avatarFromPlayer } from "@/components/art/Avatar";
import { houseAccent } from "@/components/art/color";
import type { TournamentConnection } from "@/lib/net/connection";
import { arenaDepthScale } from "./ArenaScene";

export const WIZARD_W = 130;
const WIZARD_H = WIZARD_W * 1.5;
/** Pointe de la baguette dans l'avatar en pied (viewBox 200 × 300). */
const WAND_TIP = { x: (190 / 200) * WIZARD_W, y: (168 / 300) * WIZARD_H };

interface Parts {
  root: HTMLDivElement;
  shield?: HTMLDivElement | null;
  stun?: HTMLDivElement | null;
  glow?: HTMLDivElement | null;
  aim?: HTMLDivElement | null;
}

/**
 * Les duellistes. Les positions viennent du serveur et sont lissées à chaque image ; les états
 * limités dans le temps (bouclier, étourdissement, baguette qui se charge) sont comparés à
 * l'horloge synchronisée, si bien que tous les écrans les montrent au même instant.
 */
export function DuelWizards({ players, connection, frozenAt }: { players: PlayerView[]; connection: TournamentConnection | null; frozenAt: number }) {
  const parts = useRef(new Map<string, Parts>());
  const shown = useRef(new Map<string, { x: number; y: number }>());
  const targets = useRef(new Map<string, PlayerView>());
  targets.current = new Map(players.map((p) => [p.id, p]));
  const conn = useRef(connection);
  conn.current = connection;
  const frozen = useRef(frozenAt);
  frozen.current = frozenAt;

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const k = 1 - Math.exp(-dt * 16);
      const serverNow = frozen.current || (conn.current?.clock.serverNow() ?? Date.now());
      for (const [id, p] of targets.current) {
        const part = parts.current.get(id);
        if (!part) continue;
        let s = shown.current.get(id);
        if (!s || Math.hypot(p.x - s.x, p.y - s.y) > 400) {
          s = { x: p.x, y: p.y };
          shown.current.set(id, s);
        }
        s.x += (p.x - s.x) * k;
        s.y += (p.y - s.y) * k;
        const scale = arenaDepthScale(s.y);
        part.root.style.transform = `translate(${s.x - WIZARD_W / 2}px, ${s.y - WIZARD_H}px) scale(${scale})`;
        part.root.style.zIndex = String(Math.round(s.y));
        const shielded = !p.out && p.shieldUntil > serverNow;
        const stunned = !p.out && p.stunUntil > serverNow;
        const charging = !p.out && !!p.cast && p.castUntil > serverNow;
        part.root.dataset.shield = shielded ? "1" : "0";
        part.root.dataset.stunned = stunned ? "1" : "0";
        if (part.shield) {
          part.shield.style.opacity = shielded ? String(Math.min(1, (p.shieldUntil - serverNow) / 250)) : "0";
        }
        if (part.stun) part.stun.style.opacity = stunned ? "1" : "0";
        if (part.glow) {
          const color = charging && isDuelSpell(p.cast) ? DUEL_SPELLS[p.cast].color : "transparent";
          part.glow.style.opacity = charging ? "1" : "0";
          part.glow.style.background = `radial-gradient(circle, #fff 0%, ${color} 35%, transparent 70%)`;
          part.glow.style.left = `${p.facing < 0 ? WIZARD_W - WAND_TIP.x : WAND_TIP.x}px`;
        }
        if (part.aim) {
          part.aim.style.transform = `rotate(${p.aim}rad)`;
          part.aim.style.opacity = p.out ? "0" : "0.85";
        }
      }
      for (const id of [...shown.current.keys()]) if (!targets.current.has(id)) shown.current.delete(id);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <>
      {players.map((p) => (
        <Duelist
          key={p.id}
          player={p}
          register={(part) => {
            if (part) parts.current.set(p.id, part);
            else parts.current.delete(p.id);
          }}
        />
      ))}
    </>
  );
}

const Duelist = memo(
  function Duelist({ player, register }: { player: PlayerView; register: (p: Parts | null) => void }) {
    const root = useRef<HTMLDivElement>(null);
    const body = useRef<HTMLDivElement>(null);
    const shield = useRef<HTMLDivElement>(null);
    const stun = useRef<HTMLDivElement>(null);
    const glow = useRef<HTMLDivElement>(null);
    const aim = useRef<HTMLDivElement>(null);
    const registerRef = useRef(register);
    registerRef.current = register;
    useEffect(() => {
      if (root.current) registerRef.current({ root: root.current, shield: shield.current, stun: stun.current, glow: glow.current, aim: aim.current });
      return () => registerRef.current(null);
    }, []);

    // Coup reçu : secousse et éclair rouge (sans remonter le dessin).
    const lastHit = useRef(player.hitSeq);
    useEffect(() => {
      if (player.hitSeq === lastHit.current) return;
      lastHit.current = player.hitSeq;
      body.current?.animate(
        [
          { transform: "translateX(0)", filter: "brightness(2.2) sepia(1) saturate(6) hue-rotate(-30deg)" },
          { transform: "translateX(-10px)", offset: 0.2 },
          { transform: "translateX(8px)", offset: 0.45 },
          { transform: "translateX(-4px)", offset: 0.7 },
          { transform: "translateX(0)", filter: "none" },
        ],
        { duration: 380, easing: "ease-out" },
      );
    }, [player.hitSeq]);

    const { characterName, ...art } = avatarFromPlayer(player);
    const house = isHouseId(player.house) ? HOUSES[player.house] : null;
    const accent = house ? houseAccent(house.id) : art.magic;
    const hpRatio = Math.max(0, player.hp) / DUEL_HP;
    const hpColor = hpRatio > 0.6 ? "#7fc46a" : hpRatio > 0.3 ? "#e0b44a" : "#e0573c";

    return (
      <div
        ref={root}
        className="pointer-events-none absolute top-0 left-0 origin-bottom will-change-transform"
        style={{ width: WIZARD_W, height: WIZARD_H, transform: `translate(${player.x - WIZARD_W / 2}px, ${player.y - WIZARD_H}px)` }}
        data-duelist={player.nickname}
        data-house={player.house}
        data-hp={player.hp}
        data-out={player.out ? "1" : "0"}
        data-connected={player.connected ? "1" : "0"}
      >
        {/* Cercle de la maison au sol et flèche de visée */}
        <div className="absolute bottom-[-14px] left-1/2 h-[30px] w-[110px] -translate-x-1/2 rounded-[50%] border-[3px]" style={{ borderColor: `${accent}cc`, background: `radial-gradient(ellipse, ${accent}33, transparent 70%)`, opacity: player.out ? 0.25 : 1 }} />
        <div className="absolute bottom-[1px] left-1/2 h-0 w-0" style={{ transform: "scaleY(0.36)" }}>
          <div ref={aim} className="absolute top-0 left-0 origin-left" style={{ width: 92, height: 0 }}>
            <svg viewBox="0 0 30 20" className="absolute top-[-10px] left-[62px] w-[30px]" aria-hidden>
              <path d="M 0 0 L 30 10 L 0 20 L 8 10 Z" fill={art.magic} stroke="#000" strokeOpacity="0.5" />
            </svg>
          </div>
        </div>
        <div className="absolute bottom-[-8px] left-1/2 h-4 w-20 -translate-x-1/2 rounded-[50%] bg-black/55 blur-[3px]" />

        {/* Le sorcier */}
        <div ref={body} className="absolute inset-0">
          <div className="absolute inset-0" style={player.out ? { animation: "ko-fall 1.1s cubic-bezier(.5,0,.6,1) forwards", transformOrigin: "50% 100%" } : undefined}>
            <div className="absolute inset-0" style={{ transform: player.facing < 0 ? "scaleX(-1)" : undefined }}>
              <Avatar {...art} variant="full" className="w-full" title={characterName || player.nickname} />
            </div>
          </div>
          {/* Baguette qui s'illumine avant le sort */}
          <div ref={glow} className="absolute size-[60px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-0 transition-opacity duration-75" style={{ top: WAND_TIP.y, left: WAND_TIP.x, mixBlendMode: "screen" }} />
          {/* Bouclier Protego : bulle transparente qui miroite */}
          <div ref={shield} className="absolute top-[-14px] left-1/2 size-[170px] -translate-x-1/2 rounded-full opacity-0 transition-opacity duration-100" style={{ background: "radial-gradient(circle at 50% 50%, rgb(200 230 255 / 0.05) 50%, rgb(190 225 255 / 0.32) 68%, rgb(235 248 255 / 0.75) 71%, transparent 73%)", boxShadow: "0 0 30px 6px rgb(170 215 255 / 0.35)" }}>
            <div className="absolute inset-[6px] rounded-full border-2 border-dashed border-[#e6f4ff]/50" style={{ animation: "shield-spin 3s linear infinite" }} />
            <div className="absolute inset-0 rounded-full bg-[conic-gradient(from_0deg,transparent,rgb(255_255_255/0.35),transparent_30%)]" style={{ animation: "shield-spin 1.6s linear infinite" }} />
          </div>
          {/* Stupéfixé : étoiles qui tournent autour de la tête */}
          <div ref={stun} className="absolute top-[10px] left-1/2 opacity-0 transition-opacity duration-100">
            {[0, 1, 2].map((i) => (
              <span key={i} className="absolute -mt-2 -ml-2 block text-[22px] leading-none text-[#9fd0ff]" style={{ animation: `stun-orbit 1.1s linear ${-i * 0.37}s infinite`, textShadow: "0 0 8px #5aa8ff" }}>
                ✦
              </span>
            ))}
          </div>
        </div>
        {player.out && (
          <div className="absolute inset-x-0 top-0 h-full" style={{ animation: "ghost-rise 2.4s ease-out forwards" }}>
            <div className="mx-auto mt-6 h-[110px] w-[70px] rounded-t-full bg-[radial-gradient(ellipse_at_50%_30%,rgb(230_240_255/0.55),transparent_70%)]" />
          </div>
        )}

        {/* Points de vie et nom (un sorcier éliminé n'en a plus : il gît au sol) */}
        <div className={`absolute top-[-46px] left-1/2 w-[132px] -translate-x-1/2 text-center transition-opacity duration-700 ${player.out ? "opacity-0" : ""}`}>
          <div className="dark-wood mx-auto h-[13px] w-full rounded-[2px] border border-[#000] p-[2px] shadow-[0_2px_4px_rgb(0_0_0/0.7)]" style={{ borderTop: `2px solid ${house?.primary ?? "#4a3210"}` }}>
            <div className="h-full rounded-[1px] transition-[width] duration-300" style={{ width: `${hpRatio * 100}%`, background: `linear-gradient(180deg, ${hpColor}, ${hpColor}aa)` }} />
          </div>
          <span className="mt-0.5 block text-[18px] leading-tight font-semibold whitespace-nowrap text-ivory-50" style={{ textShadow: "0 2px 3px #000, 0 0 2px #000" }}>
            {player.nickname}
            {!player.connected && <span className="ml-1 text-[13px] text-[#f0b8a0] italic">(hors ligne)</span>}
          </span>
        </div>
      </div>
    );
  },
  (a, b) => {
    const keys = ["nickname", "character", "look", "house", "wand", "color", "facing", "hp", "out", "hitSeq", "connected"] as const;
    // `register` change à chaque rendu mais ne dépend que de l'identifiant : seule l'apparence compte.
    return keys.every((k) => a.player[k] === b.player[k]);
  },
);
