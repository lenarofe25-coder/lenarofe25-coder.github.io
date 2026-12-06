"use client";

import { HALL, HOUSES, LOBBY_SPELLS, isHouseId, isLobbySpell, type PlayerView } from "@wg/shared";
import { memo, useEffect, useRef, useState } from "react";
import { sfx } from "@/lib/audio/sfx";
import { Avatar, avatarFromPlayer } from "@/components/art/Avatar";
import type { TournamentConnection } from "@/lib/net/connection";

const WIZARD_WIDTH = 140;
const { minY, maxY } = HALL.floor;
const depthScale = (y: number) => 0.72 + 0.5 * ((y - minY) / (maxY - minY));

interface Effect {
  id: number;
  playerId: string;
  spell: string;
  color: string;
  x: number;
  y: number;
}

/**
 * Les sorciers dans la Grande Salle. Positions calculées par le serveur, lissées ici à chaque image
 * (interpolation vers la dernière position reçue) ; les sorts confirmés par le serveur déclenchent les effets.
 */
export function HallWizards({ players, connection, dimmed = false }: { players: PlayerView[]; connection: TournamentConnection | null; dimmed?: boolean }) {
  const nodes = useRef(new Map<string, HTMLDivElement>());
  const lifts = useRef(new Map<string, HTMLDivElement>());
  const shown = useRef(new Map<string, { x: number; y: number }>());
  const targets = useRef(new Map<string, PlayerView>());
  targets.current = new Map(players.map((p) => [p.id, p]));
  const clockRef = useRef(connection);
  clockRef.current = connection;

  // Boucle d'animation unique : interpolation des positions et lévitation.
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const k = 1 - Math.exp(-dt * 14);
      const serverNow = clockRef.current?.clock.serverNow() ?? Date.now();
      for (const [id, p] of targets.current) {
        const node = nodes.current.get(id);
        if (!node) continue;
        let s = shown.current.get(id);
        if (!s) {
          s = { x: p.x, y: p.y };
          shown.current.set(id, s);
        }
        s.x += (p.x - s.x) * k;
        s.y += (p.y - s.y) * k;
        const scale = depthScale(s.y);
        node.style.transform = `translate(${s.x - WIZARD_WIDTH / 2}px, ${s.y - WIZARD_WIDTH * 1.5}px) scale(${scale})`;
        node.style.zIndex = String(Math.round(s.y));
        const lift = lifts.current.get(id);
        if (lift) {
          const left = p.levitateUntil - serverNow;
          const t = left > 0 ? Math.sin(Math.min(1, left / 400) * Math.PI * 0.5) : 0;
          lift.style.transform = `translateY(${-70 * t + (t > 0 ? Math.sin(now / 180) * 6 : 0)}px)`;
        }
      }
      for (const id of [...shown.current.keys()]) if (!targets.current.has(id)) shown.current.delete(id);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  // Effets des sorts : chaque incrément de spellSeq confirmé par le serveur.
  const seqs = useRef(new Map<string, number>());
  const [effects, setEffects] = useState<Effect[]>([]);
  const effectId = useRef(0);
  useEffect(() => {
    const fresh: Effect[] = [];
    for (const p of players) {
      const prev = seqs.current.get(p.id);
      seqs.current.set(p.id, p.spellSeq);
      if (prev === undefined || prev === p.spellSeq || !isLobbySpell(p.spell)) continue;
      const pos = shown.current.get(p.id) ?? { x: p.x, y: p.y };
      fresh.push({ id: ++effectId.current, playerId: p.id, spell: p.spell, color: avatarFromPlayer(p).magic, x: pos.x, y: pos.y });
    }
    if (fresh.length) {
      setEffects((e) => [...e.slice(-30), ...fresh]);
      for (const f of fresh.slice(0, 3)) {
        if (f.spell === "cheer") sfx.cheer();
        else sfx.cast(f.spell === "leviosa" ? "stupefix" : "expelliarmus");
      }
    }
  }, [players]);
  useEffect(() => {
    if (!effects.length) return;
    const t = setTimeout(() => setEffects((e) => e.slice(1)), 2200);
    return () => clearTimeout(t);
  }, [effects]);

  return (
    <div className={`absolute inset-0 transition-[filter] duration-700 ${dimmed ? "brightness-[0.35]" : ""}`}>
      {players.map((p) => (
        <div
          key={p.id}
          ref={(el) => {
            if (el) nodes.current.set(p.id, el);
            else nodes.current.delete(p.id);
          }}
          className="absolute top-0 left-0 origin-bottom will-change-transform"
          // Description publique du sorcier affiché (lecture par les tests de synchronisation et les outils d'accessibilité).
          data-wizard={p.nickname}
          data-house={p.house}
          data-character={p.character}
          data-ready={p.ready ? "1" : "0"}
          data-connected={p.connected ? "1" : "0"}
          data-lumos={p.lumos ? "1" : "0"}
          style={{ width: WIZARD_WIDTH, transform: `translate(${p.x - WIZARD_WIDTH / 2}px, ${p.y - WIZARD_WIDTH * 1.5}px)` }}
        >
          <div className="absolute bottom-[-6px] left-1/2 h-4 w-20 -translate-x-1/2 rounded-[50%] bg-black/50 blur-[3px]" />
          <div
            ref={(el) => {
              if (el) lifts.current.set(p.id, el);
              else lifts.current.delete(p.id);
            }}
          >
            <Wizard player={p} />
          </div>
        </div>
      ))}
      {effects.map((e) => (
        <SpellEffect key={e.id} effect={e} />
      ))}
    </div>
  );
}

const Wizard = memo(function Wizard({ player }: { player: PlayerView }) {
  const { characterName, ...art } = avatarFromPlayer(player);
  const house = isHouseId(player.house) ? HOUSES[player.house] : null;
  return (
    <div className={`relative ${player.connected ? "" : "opacity-40 grayscale"}`}>
      {player.lumos && (
        <div
          className="pointer-events-none absolute -top-10 left-1/2 size-56 -translate-x-1/2 rounded-full"
          style={{ background: `radial-gradient(circle, ${art.magic}40 0%, transparent 65%)` }}
        />
      )}
      <div style={{ transform: player.facing < 0 ? "scaleX(-1)" : undefined }}>
        <Avatar {...art} variant="full" lumos={player.lumos} className="w-full" title={characterName || player.nickname} />
      </div>
      <div
        className="brass absolute -bottom-9 left-1/2 -translate-x-1/2 rounded-[2px] px-2.5 pt-0.5 pb-0.5 text-center whitespace-nowrap"
        style={{ borderTop: `3px solid ${house?.primary ?? "#4a3210"}` }}
      >
        <span className="block text-[17px] leading-tight font-semibold">{player.nickname}</span>
        {player.ready && <span className="smallcaps block text-[11px] leading-none">prêt</span>}
        {!player.connected && <span className="block text-[11px] leading-none text-burgundy-700 italic">déconnecté</span>}
      </div>
    </div>
  );
}, sameLook);

/** Le rendu d'un sorcier ne dépend pas de sa position (gérée par la boucle d'animation). */
function sameLook(a: { player: PlayerView }, b: { player: PlayerView }): boolean {
  const keys = ["nickname", "character", "look", "house", "wand", "color", "ready", "connected", "facing", "lumos"] as const;
  return keys.every((k) => a.player[k] === b.player[k]);
}

function SpellEffect({ effect }: { effect: Effect }) {
  const info = isLobbySpell(effect.spell) ? LOBBY_SPELLS[effect.spell] : null;
  const scale = depthScale(effect.y);
  const top = effect.y - WIZARD_WIDTH * 1.5 * scale;
  return (
    <div className="pointer-events-none absolute" style={{ left: effect.x, top, zIndex: 2000 }}>
      {info && (
        <div
          className="absolute -translate-x-1/2 text-[28px] whitespace-nowrap italic"
          style={{ color: effect.color, textShadow: `0 0 6px ${effect.color}88, 0 2px 3px #000, 0 0 2px #000`, animation: "rise-fade 2s ease-out forwards" }}
        >
          {info.incantation} !
        </div>
      )}
      {effect.spell === "avis" &&
        Array.from({ length: 7 }, (_, i) => (
          <svg
            key={i}
            viewBox="0 0 30 14"
            className="absolute w-8"
            style={{
              left: 30,
              top: 40,
              ["--fx" as string]: `${(i % 2 ? 1 : -1) * (80 + i * 40)}px`,
              ["--fy" as string]: `${-160 - i * 30}px`,
              animation: `fly-away 1.8s ease-out ${i * 0.06}s forwards`,
            }}
          >
            <path d="M 1 10 Q 8 0 15 9 Q 22 0 29 10" stroke={effect.color} strokeWidth="3" fill="none" strokeLinecap="round" />
          </svg>
        ))}
      {(effect.spell === "cheer" || effect.spell === "leviosa" || effect.spell === "lumos") &&
        Array.from({ length: effect.spell === "cheer" ? 14 : 8 }, (_, i) => {
          const angle = (i / (effect.spell === "cheer" ? 14 : 8)) * Math.PI * 2;
          const dist = effect.spell === "cheer" ? 120 : 70;
          return (
            <span
              key={i}
              className="absolute size-3 rounded-full"
              style={{
                left: 0,
                top: 60,
                background: effect.color,
                boxShadow: `0 0 12px 3px ${effect.color}`,
                ["--fx" as string]: `${Math.cos(angle) * dist}px`,
                ["--fy" as string]: `${Math.sin(angle) * dist - (effect.spell === "leviosa" ? 60 : 0)}px`,
                animation: `fly-away 1.2s ease-out forwards`,
              }}
            />
          );
        })}
    </div>
  );
}
