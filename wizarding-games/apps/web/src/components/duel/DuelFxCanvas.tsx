"use client";

import { ARENA, DUEL_SPELLS, isDuelSpell, type FxMessage, type ProjectileView } from "@wg/shared";
import { useEffect, useRef } from "react";
import { sfx } from "@/lib/audio/sfx";
import type { TournamentConnection } from "@/lib/net/connection";
import { arenaDepthScale } from "./ArenaScene";

const W = ARENA.width;
const H = ARENA.height;
/** Résolution interne (1080p) : net sur une télé, léger pour la carte graphique. */
const RES = 1.2;

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  gravity: number;
  glow: boolean;
}
interface Ring {
  x: number;
  y: number;
  r: number;
  grow: number;
  life: number;
  max: number;
  color: string;
  width: number;
}

/** Hauteur de vol d'un sort au-dessus du sol (à hauteur de baguette), selon la profondeur. */
const airHeight = (y: number) => 88 * arenaDepthScale(y);

const colorOf = (spell: string) => (isDuelSpell(spell) ? DUEL_SPELLS[spell].color : "#ffe7a0");

/**
 * Couche d'effets du duel : sorts en vol (position recalculée à chaque image à partir de leur
 * trajectoire publiée par le serveur et de l'horloge synchronisée), étincelles, ondes de choc.
 * Les impacts, blocages et explosions sont des événements envoyés par le serveur.
 */
export function DuelFxCanvas({
  projectiles,
  connection,
  frozenAt,
  shakeTarget,
}: {
  projectiles: ProjectileView[];
  connection: TournamentConnection | null;
  frozenAt: number;
  shakeTarget: React.RefObject<HTMLDivElement | null>;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef(projectiles);
  live.current = projectiles;
  const conn = useRef(connection);
  conn.current = connection;
  const frozen = useRef(frozenAt);
  frozen.current = frozenAt;
  const particles = useRef<Particle[]>([]);
  const rings = useRef<Ring[]>([]);
  const fxCount = useRef(0);

  // Un nouveau sort apparaît : son de départ.
  const known = useRef(new Set<number>());
  useEffect(() => {
    const ids = new Set(projectiles.map((p) => p.id));
    for (const p of projectiles) if (!known.current.has(p.id)) sfx.cast(p.spell);
    known.current = ids;
  }, [projectiles]);

  // Événements ponctuels du serveur.
  useEffect(() => {
    if (!connection) return;
    const burst = (x: number, y: number, color: string, n: number, speed: number, opts: Partial<Particle> = {}) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = speed * (0.35 + Math.random() * 0.75);
        const max = 0.35 + Math.random() * 0.5;
        particles.current.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.25, life: max, max, size: 2 + Math.random() * 3, color, gravity: 420, glow: true, ...opts });
      }
    };
    const ring = (x: number, y: number, color: string, grow: number, max: number, width = 4) => rings.current.push({ x, y, r: 6, grow, life: max, max, color, width });
    const shake = (px: number) => {
      shakeTarget.current?.animate(
        [{ transform: "translate(0,0)" }, { transform: `translate(${px}px, ${-px / 2}px)` }, { transform: `translate(${-px}px, ${px / 3}px)` }, { transform: "translate(0,0)" }],
        { duration: 320, easing: "ease-out" },
      );
    };
    return connection.onFx((list: FxMessage[]) => {
      for (const fx of list) {
        fxCount.current++;
        if (canvas.current) canvas.current.dataset.fx = String(fxCount.current);
        switch (fx.k) {
          case "hit": {
            const y = fx.y - airHeight(fx.y);
            burst(fx.x, y, colorOf(fx.spell), 26, 380);
            burst(fx.x, y, "#fff4d6", 10, 260);
            ring(fx.x, y, colorOf(fx.spell), 260, 0.35, 5);
            sfx.hit();
            break;
          }
          case "block": {
            const y = fx.y - airHeight(fx.y);
            ring(fx.x, y, "#d8efff", 340, 0.4, 6);
            burst(fx.x, y, "#e6f6ff", 22, 420, { gravity: 120 });
            burst(fx.x, y, colorOf(fx.spell), 10, 300);
            sfx.block();
            break;
          }
          case "clash": {
            const y = fx.y - airHeight(fx.y);
            ring(fx.x, y, "#ffe39a", 420, 0.5, 7);
            burst(fx.x, y, "#ffd36b", 46, 520);
            for (const s of fx.spells) burst(fx.x, y, colorOf(s), 16, 420);
            sfx.sparks(true);
            shake(5);
            break;
          }
          case "wall": {
            const y = fx.y - airHeight(fx.y);
            burst(fx.x, y, colorOf(fx.spell), 16, 260);
            burst(fx.x, y, "#a89a88", 8, 120, { glow: false, gravity: 60 });
            sfx.sparks();
            break;
          }
          case "boom": {
            ring(fx.x, fx.y - 20, "#ffb347", 620, 0.6, 10);
            ring(fx.x, fx.y - 20, "#fff1c4", 380, 0.35, 5);
            burst(fx.x, fx.y - 40, "#ff8a2a", 70, 560);
            burst(fx.x, fx.y - 40, "#ffe17a", 30, 380);
            burst(fx.x, fx.y - 30, "#3b302a", 24, 140, { glow: false, gravity: -60, size: 10 });
            sfx.boom();
            shake(12);
            break;
          }
          case "stun":
            sfx.sparks();
            break;
          case "ko":
            sfx.ko();
            shake(6);
            break;
        }
      }
    });
  }, [connection, shakeTarget]);

  // Boucle de dessin.
  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    let raf = 0;
    let last = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.setTransform(RES, 0, 0, RES, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = "lighter";
      const serverNow = frozen.current || (conn.current?.clock.serverNow() ?? Date.now());

      for (const p of live.current) {
        const t = Math.max(0, (serverNow - p.t0) / 1000);
        const x = p.x0 + p.vx * t;
        const yFloor = p.y0 + p.vy * t;
        const y = yFloor - airHeight(yFloor);
        const color = colorOf(p.spell);
        const speed = Math.hypot(p.vx, p.vy) || 1;
        const ux = p.vx / speed;
        const uy = p.vy / speed;
        const len = p.spell === "confringo" ? 70 : 150;
        // Ombre lumineuse sur le sol.
        ctx.globalCompositeOperation = "source-over";
        ctx.fillStyle = "rgb(0 0 0 / 0.35)";
        ctx.beginPath();
        ctx.ellipse(x, yFloor, 16, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalCompositeOperation = "lighter";
        const glow = ctx.createRadialGradient(x, yFloor, 0, x, yFloor, 60);
        glow.addColorStop(0, `${color}55`);
        glow.addColorStop(1, `${color}00`);
        ctx.fillStyle = glow;
        ctx.fillRect(x - 60, yFloor - 60, 120, 120);
        // Traînée.
        const tx = x - ux * len;
        const ty = y - uy * len;
        const trail = ctx.createLinearGradient(x, y, tx, ty);
        trail.addColorStop(0, color);
        trail.addColorStop(1, `${color}00`);
        ctx.strokeStyle = trail;
        ctx.lineCap = "round";
        ctx.lineWidth = p.spell === "confringo" ? 26 : 12;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        if (p.spell === "stupefix") {
          // Éclair qui crépite autour du rayon.
          ctx.strokeStyle = "#d6ecff";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(x, y);
          for (let i = 1; i <= 6; i++) {
            const k = i / 6;
            ctx.lineTo(x - ux * len * k + (Math.random() - 0.5) * 16, y - uy * len * k + (Math.random() - 0.5) * 16);
          }
          ctx.stroke();
        }
        // Cœur incandescent.
        const coreR = p.spell === "confringo" ? 22 + Math.sin(now / 40) * 3 : 9;
        const core = ctx.createRadialGradient(x, y, 0, x, y, coreR * 2.4);
        core.addColorStop(0, "#ffffff");
        core.addColorStop(0.3, color);
        core.addColorStop(1, `${color}00`);
        ctx.fillStyle = core;
        ctx.beginPath();
        ctx.arc(x, y, coreR * 2.4, 0, Math.PI * 2);
        ctx.fill();
        if (p.spell === "confringo" && !frozen.current && Math.random() < 0.8) {
          particles.current.push({ x, y, vx: -ux * 60 + (Math.random() - 0.5) * 90, vy: -uy * 60 - 40 - Math.random() * 50, life: 0.5, max: 0.5, size: 3 + Math.random() * 4, color: Math.random() < 0.5 ? "#ffb347" : "#ff6a1a", gravity: -40, glow: true });
        }
      }

      // Particules et ondes.
      const ps = particles.current;
      for (let i = ps.length - 1; i >= 0; i--) {
        const q = ps[i]!;
        if (!frozen.current) {
          q.life -= dt;
          q.vy += q.gravity * dt;
          q.vx *= 1 - dt * 1.5;
          q.x += q.vx * dt;
          q.y += q.vy * dt;
        }
        if (q.life <= 0) {
          ps.splice(i, 1);
          continue;
        }
        const a = q.life / q.max;
        ctx.globalCompositeOperation = q.glow ? "lighter" : "source-over";
        ctx.globalAlpha = q.glow ? a : a * 0.6;
        ctx.fillStyle = q.color;
        ctx.beginPath();
        ctx.arc(q.x, q.y, q.size * (q.glow ? 0.6 + a * 0.6 : 1 + (1 - a) * 2), 0, Math.PI * 2);
        ctx.fill();
      }
      if (ps.length > 1500) ps.splice(0, ps.length - 1500);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "lighter";
      const rs = rings.current;
      for (let i = rs.length - 1; i >= 0; i--) {
        const r = rs[i]!;
        if (!frozen.current) {
          r.life -= dt;
          r.r += r.grow * dt;
        }
        if (r.life <= 0) {
          rs.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = r.life / r.max;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = r.width;
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, r.r, r.r * 0.55, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  return <canvas ref={canvas} width={W * RES} height={H * RES} className="pointer-events-none absolute inset-0 h-full w-full" style={{ zIndex: 1500 }} data-projectiles={projectiles.length} data-fx="0" aria-hidden />;
}
