"use client";

import { DUEL_HP, HOUSES, countdownDigit, isHouseId, type DuelSpell, type PlayerView } from "@wg/shared";
import { motion } from "framer-motion";
import { memo, useEffect, useRef, useState } from "react";
import { houseAccent } from "@/components/art/color";
import type { TournamentConnection, TournamentSnapshot } from "@/lib/net/connection";
import { useCountdown } from "@/lib/net/useCountdown";
import { buzz, castSpell } from "./actions";
import { PadToolbar } from "./Gamepad";
import { Joystick } from "./Joystick";
import { SpellButton } from "./SpellButton";

/** Heure serveur, rafraîchie régulièrement (bouclier, étourdissement). */
function useServerNow(connection: TournamentConnection | null, active: boolean, ms = 100): number {
  const [now, setNow] = useState(() => connection?.clock.serverNow() ?? Date.now());
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(connection?.clock.serverNow() ?? Date.now()), ms);
    return () => clearInterval(t);
  }, [connection, active, ms]);
  return now;
}

/**
 * Manette du Duel de sorciers. Joystick (déplacement et visée) et quatre sorts utilisables en même
 * temps. Tout est décidé par le serveur : la manette affiche ses points de vie, ses boucliers et ses
 * temps de recharge tels qu'il les confirme.
 */
export function DuelPad({ me, snapshot, connection, magic }: { me: PlayerView; snapshot: TournamentSnapshot; connection: TournamentConnection | null; magic: string }) {
  const stage = snapshot.stage;
  const remaining = useCountdown(connection, snapshot.phaseEndsAt, snapshot.paused, snapshot.pausedRemainingMs, 100);
  const fighting = stage === "fight" && !snapshot.paused;
  const now = useServerNow(connection, fighting);
  const stunned = fighting && me.stunUntil > now;
  const shielded = fighting && me.shieldUntil > now;
  const alive = snapshot.players.filter((p) => !p.out).length;

  // Retour haptique : coups reçus, élimination, début du duel.
  const lastHit = useRef(me.hitSeq);
  useEffect(() => {
    if (me.hitSeq !== lastHit.current) {
      lastHit.current = me.hitSeq;
      buzz(me.out ? [120, 60, 300] : [60, 30, 60]);
    }
  }, [me.hitSeq, me.out]);
  useEffect(() => {
    if (stage === "fight") buzz([40, 40, 120]);
  }, [stage]);

  if (stage === "victory" || stage === "scores") return <DuelResult me={me} snapshot={snapshot} />;

  let banner: React.ReactNode = null;
  if (stage === "arena" || stage === "roster") {
    banner = (
      <>
        <p className="title text-2xl short:hidden tight:text-xl">Le Duel de sorciers</p>
        <p className="text-base leading-snug text-ink-soft italic short:text-xs tight:text-sm">
          Joystick : se déplacer et viser · le sort part vers l&apos;adversaire visé. Prends tes marques, le duel commence dans {Math.ceil(remaining / 1000)} s.
        </p>
      </>
    );
  } else if (stage === "countdown") {
    const n = countdownDigit(remaining, snapshot.stageMs);
    banner = (
      <p className="title text-3xl short:text-xl" data-pad-countdown={n}>
        Baguette en garde… {n}
      </p>
    );
  } else if (me.out) {
    const by = snapshot.players.find((p) => p.id === me.eliminatedBy);
    banner = (
      <>
        <p className="title text-2xl text-burgundy-700 short:text-base tight:text-xl">Tu es éliminé</p>
        <p className="text-base leading-snug text-ink-soft italic short:text-xs tight:text-sm">
          {by ? `${by.nickname} t'a vaincu.` : "Tu as quitté le duel."} Regarde la fin sur le grand écran : {alive} sorcier{alive > 1 ? "s" : ""} en lice.
        </p>
      </>
    );
  } else if (stunned) {
    banner = <p className="title text-2xl text-[#2a5d9a] short:text-lg">Stupéfixé ! Tu ne peux plus bouger…</p>;
  } else {
    banner = (
      <p className="text-lg leading-snug text-ink-soft italic short:text-sm tight:text-base">
        Le joystick déplace et vise · <span className="not-italic">{alive}</span> sorcier{alive > 1 ? "s" : ""} en lice
      </p>
    );
  }

  const disabled = !fighting || me.out || stunned;
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 tight:gap-1.5" onContextMenu={(e) => e.preventDefault()} data-duel-pad={stage}>
      <PadToolbar connection={connection}>
        <span className="smallcaps text-sm text-gold-300">
          {alive} en lice
        </span>
      </PadToolbar>
      {/* À l'horizontale, points de vie et message tiennent sur une seule ligne. */}
      <div className="flex shrink-0 flex-col gap-2 tight:gap-1.5 short:flex-row short:items-center short:gap-3">
        <HealthBar hp={me.hp} shielded={shielded} stunned={stunned} out={me.out} />
        {/* Hauteur fixe : les boutons ne bougent jamais sous les doigts quand le message change. */}
        <div className="parchment flex h-[5.5rem] shrink-0 flex-col items-center justify-center overflow-hidden rounded-[2px] px-4 text-center short:h-11 short:flex-1 short:shrink short:px-2 tight:h-16 tight:px-3 tiny:h-14">{banner}</div>
      </div>
      <DuelControls me={me} connection={connection} magic={magic} disabled={disabled} moveDisabled={me.out} />
      {snapshot.paused && (
        <div className="castle-sky fixed inset-0 z-30 flex flex-col items-center justify-center px-6 text-center">
          <p className="title text-gilded text-6xl">Pause</p>
          <p className="mt-2 text-xl text-ivory-200 italic">Le maître du jeu a figé le duel. Attends la reprise.</p>
        </div>
      )}
    </div>
  );
}

function HealthBar({ hp, shielded, stunned, out }: { hp: number; shielded: boolean; stunned: boolean; out: boolean }) {
  const ratio = Math.max(0, hp) / DUEL_HP;
  const color = ratio > 0.6 ? "#7fc46a" : ratio > 0.3 ? "#e0b44a" : "#e0573c";
  return (
    <div className="flex items-center gap-3 short:w-[45%] short:shrink-0 short:gap-2" data-my-hp={hp}>
      <span className="smallcaps w-10 text-sm text-ivory-200 short:w-6">PV</span>
      <div className="dark-wood relative h-5 flex-1 rounded-[2px] border border-black p-[2px]" style={{ boxShadow: shielded ? "0 0 12px 3px rgb(190 225 255 / 0.7)" : undefined }}>
        <motion.div className="h-full rounded-[1px]" animate={{ width: `${ratio * 100}%` }} transition={{ duration: 0.25 }} style={{ background: `linear-gradient(180deg, ${color}, ${color}aa)` }} />
      </div>
      <span className="w-16 text-right font-serif text-xl short:w-9 short:text-lg font-semibold tabular-nums text-ivory-50">{out ? "0" : hp}</span>
      <span className="smallcaps w-20 text-sm short:w-16 short:text-xs" data-status={shielded ? "shield" : stunned ? "stunned" : "none"} style={{ color: shielded ? "#cfe8ff" : "#9fd0ff" }}>
        {shielded ? "Protégé" : stunned ? "Étourdi" : ""}
      </span>
    </div>
  );
}

/**
 * Joystick et boutons : ne se redessinent pas quand le sorcier se déplace, seulement quand un sort
 * est confirmé ou que l'état change (multi-touch fluide).
 */
const DuelControls = memo(
  function DuelControls({ me, connection, magic, disabled, moveDisabled }: { me: PlayerView; connection: TournamentConnection | null; magic: string; disabled: boolean; moveDisabled: boolean }) {
    const house = isHouseId(me.house) ? HOUSES[me.house] : null;
    const button = (spell: DuelSpell, color: string, size: "md" | "lg" | "xl" = "md") => (
      <SpellButton key={spell} spell={spell} size={size} color={color} confirmedSeq={me.spellSeq} confirmedSpell={me.spell} disabled={disabled} onCast={() => castSpell(connection, spell)} />
    );
    return (
      <div className="flex min-h-0 flex-1 flex-col-reverse gap-3 tight:gap-2 short:gap-2 landscape:flex-row">
        <Joystick
          color={house ? houseAccent(house.id) : magic}
          disabled={moveDisabled}
          onMove={(x, y) => connection?.sendMove(x, y)}
          className="min-h-[12rem] flex-1 rounded-[3px] short:min-h-0 tight:min-h-[9rem] tiny:min-h-[7.5rem] border border-gold-600/25 bg-black/25 shadow-[inset_0_4px_18px_rgb(0_0_0/0.6)]"
        />
        <div className="grid shrink-0 grid-cols-2 place-content-center place-items-center gap-x-3 gap-y-2 tight:gap-y-1 short:gap-y-1 landscape:w-[min(48%,19rem)]">
          {button("protego", "#cfe8ff")}
          {button("confringo", "#ff9a2e")}
          {button("stupefix", "#5aa8ff")}
          {button("expelliarmus", "#ff4a3a", "xl")}
        </div>
      </div>
    );
  },
  (a, b) =>
    a.connection === b.connection &&
    a.magic === b.magic &&
    a.disabled === b.disabled &&
    a.moveDisabled === b.moveDisabled &&
    a.me.spellSeq === b.me.spellSeq &&
    a.me.spell === b.me.spell &&
    a.me.house === b.me.house,
);

/** Résultats sur le téléphone : sa place, ses points, ceux de sa maison. */
function DuelResult({ me, snapshot }: { me: PlayerView; snapshot: TournamentSnapshot }) {
  const winner = snapshot.players.find((p) => p.id === snapshot.winnerId);
  const won = winner?.id === me.id;
  const house = isHouseId(me.house) ? HOUSES[me.house] : null;
  const pending = snapshot.stage === "victory" && me.place === 0;
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center" data-duel-result={me.place}>
      <p className="smallcaps text-gold-400">Fin du duel</p>
      <h2 className="title text-gilded text-5xl short:text-3xl">{won ? "Victoire !" : winner ? `${winner.nickname} l'emporte` : "Duel terminé"}</h2>
      {!pending && (
        <div className="parchment w-full max-w-sm rounded-[2px] px-5 py-4">
          <p className="font-serif text-5xl font-semibold text-burgundy-700">{me.place === 1 ? "1re" : `${me.place}e`} place</p>
          <p className="mt-1 text-lg text-ink-soft italic">
            {me.kos} sorcier{me.kos > 1 ? "s" : ""} éliminé{me.kos > 1 ? "s" : ""} · {me.hp} PV restants
          </p>
          <p className="mt-2 font-serif text-3xl font-semibold text-ink">+{me.gamePoints} points</p>
          {house && (
            <p className="mt-1 text-lg" style={{ color: house.primary }}>
              {HOUSES[house.id].name} : {snapshot.housePoints[house.id] ?? 0} points au total
            </p>
          )}
        </div>
      )}
      <p className="text-base text-ivory-200 italic">Retour dans la Grande Salle dans quelques instants…</p>
    </div>
  );
}
