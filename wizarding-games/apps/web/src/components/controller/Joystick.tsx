"use client";

import { useEffect, useRef, useState } from "react";

const SEND_INTERVAL_MS = 66;

/** Rayon de course du manche, en pixels. */
const RADIUS = 64;
/** Taille du socle (rose des vents). */
const BASE = 176;

/**
 * Joystick flottant : toute la zone est tactile et le socle se place sous le pouce, là où il se pose
 * (pas besoin de viser un petit cercle pendant une épreuve). Multi-touch : il ne suit que le doigt qui
 * l'a saisi, les autres doigts restent libres pour les boutons.
 * Envoie la direction au serveur au plus ~15 fois par seconde, et 0,0 au relâchement,
 * quand l'écran se met en veille ou quand le composant disparaît.
 */
export function Joystick({
  onMove,
  color,
  disabled = false,
  className = "",
}: {
  onMove: (x: number, y: number) => void;
  color: string;
  disabled?: boolean;
  className?: string;
}) {
  const zone = useRef<HTMLDivElement>(null);
  const pointer = useRef<number | null>(null);
  const target = useRef({ x: 0, y: 0 });
  const sent = useRef({ x: 0, y: 0, at: 0 });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  /** Centre du socle dans la zone (null = position de repos, au centre). */
  const [origin, setOrigin] = useState<{ x: number; y: number } | null>(null);
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;

  const flush = () => {
    timer.current = null;
    const { x, y } = target.current;
    if (x === sent.current.x && y === sent.current.y) return;
    sent.current = { x, y, at: Date.now() };
    onMoveRef.current(x, y);
  };
  const schedule = () => {
    if (timer.current) return;
    const wait = Math.max(0, SEND_INTERVAL_MS - (Date.now() - sent.current.at));
    timer.current = setTimeout(flush, wait);
  };
  const release = () => {
    pointer.current = null;
    target.current = { x: 0, y: 0 };
    setKnob({ x: 0, y: 0 });
    setOrigin(null);
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    flush();
  };

  useEffect(() => {
    const onHide = () => document.visibilityState === "hidden" && release();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("blur", release);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("blur", release);
      release();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (disabled) release();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disabled]);

  const update = (clientX: number, clientY: number, from: { x: number; y: number }) => {
    const r = zone.current!.getBoundingClientRect();
    let dx = (clientX - r.left - from.x) / RADIUS;
    let dy = (clientY - r.top - from.y) / RADIUS;
    const len = Math.hypot(dx, dy);
    if (len > 1) {
      dx /= len;
      dy /= len;
    }
    const round = (v: number) => Math.round(v * 100) / 100;
    target.current = { x: round(dx), y: round(dy) };
    setKnob({ x: dx, y: dy });
    schedule();
  };

  const start = (clientX: number, clientY: number) => {
    const r = zone.current!.getBoundingClientRect();
    // Le socle se pose sous le doigt, sans déborder de la zone.
    const half = BASE / 2;
    const from = {
      x: Math.min(Math.max(clientX - r.left, half), Math.max(half, r.width - half)),
      y: Math.min(Math.max(clientY - r.top, half), Math.max(half, r.height - half)),
    };
    setOrigin(from);
    update(clientX, clientY, from);
    return from;
  };
  const originRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // Taille de la zone (le socle se repose en son centre ; elle change en tournant le téléphone).
  const [size, setSize] = useState({ w: BASE, h: BASE });
  useEffect(() => {
    const el = zone.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const center = origin ?? { x: size.w / 2, y: size.h / 2 };
  return (
    <div
      ref={zone}
      role="application"
      aria-label="Joystick : pose le pouce n'importe où dans cette zone et fais-le glisser pour déplacer ton sorcier"
      className={`relative touch-none select-none ${disabled ? "opacity-40" : ""} ${className}`}
      onPointerDown={(e) => {
        if (disabled || pointer.current !== null) return;
        pointer.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        originRef.current = start(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => e.pointerId === pointer.current && update(e.clientX, e.clientY, originRef.current)}
      onPointerUp={(e) => e.pointerId === pointer.current && release()}
      onPointerCancel={(e) => e.pointerId === pointer.current && release()}
      onLostPointerCapture={(e) => e.pointerId === pointer.current && release()}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div
        className={`brass pointer-events-none absolute rounded-full p-2 transition-opacity ${origin ? "opacity-100" : "opacity-80"}`}
        style={{ width: BASE, height: BASE, left: center.x - BASE / 2, top: center.y - BASE / 2 }}
      >
        <CompassRose />
        <div
          className="brass absolute top-1/2 left-1/2 flex size-16 items-center justify-center rounded-full"
          style={{
            transform: `translate(calc(-50% + ${knob.x * RADIUS}px), calc(-50% + ${knob.y * RADIUS}px))`,
            transition: pointer.current === null ? "transform 0.15s ease-out" : "none",
          }}
        >
          <span
            className="size-9 rounded-full border border-black/40"
            style={{ background: `radial-gradient(circle at 40% 35%, ${color} 0%, ${color}aa 45%, #1a1008 100%)`, boxShadow: "inset 0 2px 4px rgb(0 0 0 / 0.6)" }}
          />
        </div>
      </div>
    </div>
  );
}

/** Rose des vents gravée sur un disque de bois sombre. */
function CompassRose() {
  const points = (r: number, w: number, rot: number) =>
    [0, 90, 180, 270].map((a) => (
      <path key={a + rot} d={`M 50 ${50 - r} L ${50 + w} 50 L 50 ${50 + w} L ${50 - w} 50 Z`} transform={`rotate(${a + rot} 50 50)`} />
    ));
  return (
    <svg viewBox="0 0 100 100" className="dark-wood size-full rounded-full shadow-[inset_0_4px_12px_rgb(0_0_0/0.8)]" aria-hidden>
      <circle cx="50" cy="50" r="44" fill="none" stroke="#c9a45c" strokeOpacity="0.55" strokeWidth="0.6" />
      <circle cx="50" cy="50" r="41" fill="none" stroke="#c9a45c" strokeOpacity="0.35" strokeWidth="0.4" strokeDasharray="0.8 2.4" />
      <g fill="#c9a45c" fillOpacity="0.28">{points(30, 5, 45)}</g>
      <g fill="#c9a45c" fillOpacity="0.5">{points(40, 6, 0)}</g>
      <g fill="#e4cc8e" fontFamily="var(--font-title)" fontSize="8" textAnchor="middle" fillOpacity="0.8">
        <text x="50" y="9.5">N</text>
        <text x="94" y="53">E</text>
        <text x="50" y="97">S</text>
        <text x="6" y="53">O</text>
      </g>
    </svg>
  );
}
