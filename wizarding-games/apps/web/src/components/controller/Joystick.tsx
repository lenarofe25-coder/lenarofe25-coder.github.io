"use client";

import { useEffect, useRef, useState } from "react";

const SEND_INTERVAL_MS = 66;

/**
 * Joystick tactile (multi-touch : il ne suit que le doigt qui l'a saisi).
 * Envoie la direction au serveur au plus ~15 fois par seconde, et 0,0 au relâchement,
 * quand l'écran se met en veille ou quand le composant disparaît.
 */
export function Joystick({ onMove, color, disabled = false }: { onMove: (x: number, y: number) => void; color: string; disabled?: boolean }) {
  const base = useRef<HTMLDivElement>(null);
  const pointer = useRef<number | null>(null);
  const target = useRef({ x: 0, y: 0 });
  const sent = useRef({ x: 0, y: 0, at: 0 });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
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

  const update = (clientX: number, clientY: number) => {
    const el = base.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const radius = r.width / 2;
    let dx = (clientX - (r.left + radius)) / radius;
    let dy = (clientY - (r.top + radius)) / radius;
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

  return (
    <div
      ref={base}
      role="application"
      aria-label="Joystick : fais glisser pour déplacer ton sorcier"
      className={`relative size-44 shrink-0 touch-none rounded-full border-2 border-gold-400/40 select-none ${disabled ? "opacity-40" : ""}`}
      style={{ background: "radial-gradient(circle, #1b2750 0%, #0a1024 70%)", boxShadow: "inset 0 4px 18px rgb(0 0 0 / 0.7)" }}
      onPointerDown={(e) => {
        if (disabled || pointer.current !== null) return;
        pointer.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        update(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => e.pointerId === pointer.current && update(e.clientX, e.clientY)}
      onPointerUp={(e) => e.pointerId === pointer.current && release()}
      onPointerCancel={(e) => e.pointerId === pointer.current && release()}
      onLostPointerCapture={(e) => e.pointerId === pointer.current && release()}
    >
      {["↑", "→", "↓", "←"].map((arrow, i) => (
        <span
          key={arrow}
          className="absolute text-gold-400/40"
          style={{ left: "50%", top: "50%", transform: `translate(-50%, -50%) rotate(${i * 90}deg) translateY(-4.6rem) rotate(${-i * 90}deg)` }}
          aria-hidden
        >
          {arrow}
        </span>
      ))}
      <div
        className="absolute top-1/2 left-1/2 size-20 rounded-full border-2"
        style={{
          transform: `translate(calc(-50% + ${knob.x * 3.4}rem), calc(-50% + ${knob.y * 3.4}rem))`,
          borderColor: color,
          background: `radial-gradient(circle at 40% 35%, #fff4 0%, ${color}66 40%, #0a1024 100%)`,
          boxShadow: `0 0 ${pointer.current !== null ? 24 : 10}px ${color}`,
          transition: pointer.current === null ? "transform 0.15s ease-out" : "none",
        }}
      />
    </div>
  );
}
