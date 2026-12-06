"use client";

import {
  ClientMessage,
  GAME_INFO,
  HOUSES,
  INGREDIENTS,
  MAZE,
  POTIONS,
  POTION_EVENT_TEXT,
  SNITCH,
  SNITCH_TOTAL_HOOPS,
  countdownDigit,
  describeStep,
  ingredientOrder,
  isHouseId,
  isTournamentGame,
  type PlayerView,
  type PotionEvent,
  type SecretMessage,
} from "@wg/shared";
import { memo, useEffect, useRef, useState, type ReactNode } from "react";
import { houseAccent } from "@/components/art/color";
import { useServerNow } from "@/components/games/common";
import type { TournamentConnection, TournamentSnapshot } from "@/lib/net/connection";
import { useCountdown } from "@/lib/net/useCountdown";
import { buzz } from "./actions";
import { PadToolbar } from "./Gamepad";
import { Joystick } from "./Joystick";

/** Envoie une action d'épreuve (le serveur décide de tout). */
function act(connection: TournamentConnection | null, action: string): void {
  if (!connection) return;
  buzz(20);
  connection.send(ClientMessage.ACTION, { action });
}

/**
 * Bouton d'action rond. Sa recharge s'affiche d'après l'échéance confirmée par le serveur
 * (`readyAt`, heure serveur) : la manette ne simule rien.
 */
function ActionButton({
  label,
  hint,
  color,
  onPress,
  readyAt = 0,
  now,
  disabled = false,
  big = false,
  name,
}: {
  label: string;
  hint?: string;
  color: string;
  onPress: () => void;
  readyAt?: number;
  now: number;
  disabled?: boolean;
  big?: boolean;
  name: string;
}) {
  const cooling = readyAt > now;
  const off = disabled || cooling;
  return (
    <button
      type="button"
      data-action={name}
      disabled={off}
      onPointerDown={(e) => {
        e.preventDefault();
        if (!off) onPress();
      }}
      className={`brass relative flex shrink-0 flex-col items-center justify-center rounded-full p-[4px] select-none ${big ? "size-[7.5rem] tight:size-[6.2rem] short:size-[5rem]" : "size-[5.6rem] tight:size-[4.9rem] short:size-[4.2rem]"} ${off ? "opacity-50" : "active:scale-95"}`}
      style={{ touchAction: "none" }}
    >
      <span
        className="flex size-full flex-col items-center justify-center rounded-full border border-black/50 text-center"
        style={{
          background: `radial-gradient(circle at 40% 30%, ${color}, ${color}88 55%, #1a1008)`,
        }}
      >
        <span className={`title leading-none text-ivory-50 drop-shadow-[0_1px_2px_#000] ${big ? "text-xl" : "text-base"}`}>{label}</span>
        {hint && <span className="mt-0.5 text-[11px] leading-none text-ivory-50/85">{hint}</span>}
        {cooling && <span className="mt-0.5 text-sm font-semibold text-ivory-50 tabular-nums">{Math.ceil((readyAt - now) / 1000)}</span>}
      </span>
    </button>
  );
}

function Banner({ children }: { children: ReactNode }) {
  return (
    <div className="parchment flex h-[4.6rem] shrink-0 flex-col items-center justify-center overflow-hidden rounded-[2px] px-3 text-center short:h-11 tight:h-16">{children}</div>
  );
}

/** Manette des épreuves 2 à 5 : présentation, compte à rebours, jeu, résultats. */
export function ArenaPad({
  me,
  snapshot,
  connection,
  magic,
  secret,
}: {
  me: PlayerView;
  snapshot: TournamentSnapshot;
  connection: TournamentConnection | null;
  magic: string;
  secret: SecretMessage | null;
}) {
  const stage = snapshot.stage;
  const remaining = useCountdown(connection, snapshot.phaseEndsAt, snapshot.paused, snapshot.pausedRemainingMs, 200);
  const info = isTournamentGame(snapshot.game) ? GAME_INFO[snapshot.game] : null;
  useEffect(() => {
    if (stage === "play") buzz([40, 40, 120]);
  }, [stage]);

  let body: ReactNode;
  if (stage === "results") body = <ArenaResult me={me} snapshot={snapshot} />;
  else if (stage === "play") {
    if (snapshot.game === "snitch") body = <SnitchPad me={me} connection={connection} magic={magic} paused={snapshot.paused} remaining={remaining} />;
    else if (snapshot.game === "potions") body = <PotionPad me={me} snapshot={snapshot} connection={connection} secret={secret} />;
    else if (snapshot.game === "maze") body = <MazePad me={me} connection={connection} paused={snapshot.paused} remaining={remaining} />;
    else body = <HousesPad me={me} snapshot={snapshot} connection={connection} magic={magic} remaining={remaining} />;
  } else {
    const n = countdownDigit(remaining, snapshot.stageMs);
    body = (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center" data-arena-wait={stage}>
        <p className="smallcaps text-gold-400">{info ? `Épreuve ${info.number} · ${info.place}` : "Épreuve"}</p>
        <h2 className="title text-gilded text-4xl short:text-2xl">{info?.title}</h2>
        {stage === "countdown" ? (
          <p className="title text-gilded text-8xl" data-pad-countdown={n}>
            {n}
          </p>
        ) : (
          <>
            <p className="parchment rounded-[2px] px-4 py-3 text-lg leading-snug text-ink">{info?.controls}</p>
            <p className="text-base text-ivory-200 italic">Regarde les règles sur le grand écran. Départ dans {Math.ceil(remaining / 1000)} s.</p>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 tight:gap-1.5" onContextMenu={(e) => e.preventDefault()} data-arena-pad={`${snapshot.game}:${stage}`}>
      <PadToolbar connection={connection}>
        <span className="smallcaps text-sm text-gold-300">{info?.title.replace(/^(Le|La) /, "")}</span>
      </PadToolbar>
      {body}
      {snapshot.paused && (
        <div className="castle-sky fixed inset-0 z-30 flex flex-col items-center justify-center px-6 text-center">
          <p className="title text-gilded text-6xl">Pause</p>
          <p className="mt-2 text-xl text-ivory-200 italic">Le maître du jeu a figé l&apos;épreuve. Attends la reprise.</p>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Vif d'or

const SnitchPad = memo(function SnitchPad({
  me,
  connection,
  magic,
  paused,
  remaining,
}: {
  me: PlayerView;
  connection: TournamentConnection | null;
  magic: string;
  paused: boolean;
  remaining: number;
}) {
  const now = useServerNow(connection, !paused, 150);
  const stunned = me.stunUntil > now;
  const color = isHouseId(me.house) ? houseAccent(me.house) : magic;
  const lap = Math.min(SNITCH.laps, Math.floor(me.progress / SNITCH.hoops.length) + 1);
  const lastHit = useRef(me.hitSeq);
  useEffect(() => {
    if (me.hitSeq !== lastHit.current) {
      lastHit.current = me.hitSeq;
      buzz([60, 30, 60]);
    }
  }, [me.hitSeq]);
  return (
    <>
      <Banner>
        {me.finishedAt ? (
          <p className="title text-2xl text-burgundy-700">Arrivé ! Va chercher le Vif d'or…</p>
        ) : stunned ? (
          <p className="title text-xl text-burgundy-700">Cognard ! Ton balai cale…</p>
        ) : (
          <p className="text-lg leading-tight text-ink" data-pad-hoops={me.progress}>
            Tour {lap}/{SNITCH.laps} · anneau <b>{(me.progress % SNITCH.hoops.length) + 1}</b> · {me.progress}/{SNITCH_TOTAL_HOOPS}
            <span className="block text-sm text-ink-soft italic">
              {me.stat} fiole{me.stat > 1 ? "s" : ""}
              {me.status === "snitch" ? " · Vif d'or attrapé !" : ""} · {Math.ceil(remaining / 1000)} s
            </span>
          </p>
        )}
      </Banner>
      <div className="flex min-h-0 flex-1 flex-col-reverse gap-3 tight:gap-2 landscape:flex-row">
        <Joystick
          color={color}
          disabled={paused}
          onMove={(x, y) => connection?.sendMove(x, y)}
          className="min-h-[12rem] flex-1 rounded-[3px] border border-gold-600/25 bg-black/25 shadow-[inset_0_4px_18px_rgb(0_0_0/0.6)] short:min-h-0 tight:min-h-[9rem]"
        />
        <div className="flex shrink-0 items-center justify-center gap-3 landscape:w-[min(46%,18rem)] landscape:flex-wrap">
          <ActionButton name="brake" label="Freiner" color="#6a7a8a" now={now} readyAt={me.readyB} disabled={paused || stunned} onPress={() => act(connection, "brake")} />
          <ActionButton name="boost" label="Accélérer" color="#e0902e" now={now} readyAt={me.readyA} disabled={paused || stunned} big onPress={() => act(connection, "boost")} />
          <ActionButton
            name="roll"
            label="Tonneau"
            hint="esquive"
            color="#5a8ad0"
            now={now}
            readyAt={me.readyC}
            disabled={paused || stunned}
            onPress={() => act(connection, "roll")}
          />
        </div>
      </div>
    </>
  );
});

// ---------------------------------------------------------------- Potions

function PotionPad({ me, snapshot, connection, secret }: { me: PlayerView; snapshot: TournamentSnapshot; connection: TournamentConnection | null; secret: SecretMessage | null }) {
  const now = useServerNow(connection, !snapshot.paused, 100);
  const recipe = secret?.recipe ?? null;
  const step = recipe?.steps[me.stat2];
  const resting = me.actionAt > now;
  const event = snapshot.event && snapshot.eventUntil > now ? (snapshot.event as PotionEvent) : null;
  const shelf = ingredientOrder(snapshot.shelf);
  // Tours de cuillère comptés sur ce téléphone, pour que le joueur sache où il en est.
  const [stirs, setStirs] = useState(0);
  useEffect(() => setStirs(0), [me.stat2, secret?.seq]);
  const lastSeq = useRef(me.hitSeq);
  useEffect(() => {
    if (me.hitSeq !== lastSeq.current) {
      lastSeq.current = me.hitSeq;
      buzz(me.status === "fail" ? [120, 60, 120] : [30, 30, 30, 30, 80]);
    }
  }, [me.hitSeq, me.status]);
  const disabled = snapshot.paused || resting || !recipe;
  const potion = recipe ? POTIONS[recipe.potion] : null;
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 short:flex-row short:gap-3" data-potion-pad>
      {/* À l'horizontale : recette et ingrédients à gauche, chaleur et boutons à droite. */}
      <div className="flex min-h-0 flex-col gap-2 short:flex-1 short:overflow-y-auto">
        {/* Recette secrète : visible sur ce seul téléphone. */}
        <div className="parchment shrink-0 rounded-[2px] px-3 py-2 short:py-1" data-recipe={recipe ? recipe.steps.length : 0}>
          <p className="title text-lg leading-tight" style={{ color: potion ? "#5a2a10" : undefined }}>
            {potion ? potion.name : "La recette arrive…"}
            <span className="ml-2 text-sm text-ink-soft italic">
              {me.progress} réussie{me.progress > 1 ? "s" : ""} · {me.stat} ratée{me.stat > 1 ? "s" : ""}
            </span>
          </p>
          <ol className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[15px] leading-tight">
            {recipe?.steps.map((s, i) => (
              <li
                key={i}
                className={i === me.stat2 && !resting ? "font-bold text-burgundy-700" : i < me.stat2 ? "text-ink-soft line-through" : "text-ink"}
                data-step-current={i === me.stat2 ? 1 : 0}
              >
                {i + 1}. {describeStep(s)}
              </li>
            ))}
          </ol>
        </div>
        {event && <p className="shrink-0 rounded-[2px] bg-burgundy-700/80 px-2 py-1 text-center text-sm text-ivory-50">{POTION_EVENT_TEXT[event]}</p>}
        {!resting && (
          <div className="grid shrink-0 grid-cols-4 gap-1.5">
            {shelf.map((id) => {
              const ing = INGREDIENTS.find((i) => i.id === id)!;
              return (
                <button
                  key={id}
                  type="button"
                  data-ingredient={id}
                  disabled={disabled}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    if (!disabled) act(connection, `add:${id}`);
                  }}
                  className="dark-wood flex min-h-[3.4rem] flex-col items-center justify-center rounded-[3px] border border-gold-600/40 px-1 text-center text-[12px] leading-tight text-ivory-50 active:scale-95 disabled:opacity-50 tight:min-h-[2.9rem] short:min-h-[2.6rem]"
                  style={{
                    borderBottom: `4px solid ${ing.color}`,
                    touchAction: "none",
                  }}
                >
                  <span className="mb-0.5 block size-3 rounded-full short:hidden" style={{ background: ing.color }} />
                  {ing.name}
                </button>
              );
            })}
          </div>
        )}
      </div>
      {resting ? (
        <div className="flex flex-1 flex-col items-center justify-center text-center" data-potion-result={me.status}>
          <p className="title text-gilded text-5xl">{me.status === "fail" ? "Boum !" : "Réussie !"}</p>
          <p className="mt-2 text-lg text-ivory-200 italic">{me.status === "fail" ? "Le chaudron a explosé. Nouvelle recette…" : "Une potion de plus ! Nouvelle recette…"}</p>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-2 short:w-[16rem] short:flex-none short:justify-center">
          <HeatGauge heat={me.meter} target={step?.k === "heat" ? step : null} heating={me.carry} />
          <div className="mt-auto flex shrink-0 items-center justify-center gap-5 pb-1">
            <ActionButton
              name="stir"
              label="Remuer"
              hint={step?.k === "stir" ? `${stirs}/${step.n}` : undefined}
              color="#8a6a3a"
              now={now}
              disabled={disabled || me.carry}
              onPress={() => {
                setStirs((n) => n + 1);
                act(connection, "stir");
              }}
            />
            {me.carry ? (
              <ActionButton name="stop" label="Arrêter" hint="le feu" color="#2e8a5a" now={now} big disabled={disabled} onPress={() => act(connection, "stop")} />
            ) : (
              <ActionButton name="heat" label="Chauffer" color="#d0502e" now={now} big disabled={disabled} onPress={() => act(connection, "heat")} />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function HeatGauge({ heat, target, heating }: { heat: number; target: { min: number; max: number } | null; heating: boolean }) {
  return (
    <div className="shrink-0" data-heat={heat.toFixed(2)}>
      <div className="relative h-6 rounded-[3px] border border-black bg-black/70">
        {target && (
          <span
            className="absolute inset-y-0 rounded-[2px] bg-[#4ac85a]/70"
            style={{
              left: `${target.min * 100}%`,
              width: `${(target.max - target.min) * 100}%`,
            }}
          />
        )}
        <span
          className="absolute inset-y-0 left-0 rounded-[2px]"
          style={{
            width: `${heat * 100}%`,
            background: "linear-gradient(90deg, #f2c94c, #ff5a2e)",
            opacity: 0.85,
            transition: "width 0.1s linear",
          }}
        />
      </div>
      <p className="mt-0.5 text-center text-xs text-ivory-200/80 italic">
        {target ? (heating ? "Arrête le feu dans la zone verte !" : "Chauffe, puis arrête dans la zone verte") : "Chaleur du chaudron"}
      </p>
    </div>
  );
}

// ---------------------------------------------------------------- Labyrinthe

function MazePad({ me, connection, paused, remaining }: { me: PlayerView; connection: TournamentConnection | null; paused: boolean; remaining: number }) {
  const now = useServerNow(connection, !paused, 150);
  const frozen = me.stunUntil > now;
  const held = useRef<string | null>(null);
  const press = (dir: string, x: number, y: number) => {
    held.current = dir;
    buzz(8);
    connection?.sendMove(x, y);
  };
  const release = (dir: string) => {
    if (held.current !== dir) return;
    held.current = null;
    connection?.sendMove(0, 0);
  };
  useEffect(() => () => connection?.sendMove(0, 0), [connection]);
  const lastCaught = useRef(me.stat2);
  useEffect(() => {
    if (me.stat2 !== lastCaught.current) {
      lastCaught.current = me.stat2;
      buzz([120, 60, 200]);
    }
  }, [me.stat2]);
  const arrow = (dir: string, x: number, y: number, label: string, cls: string) => (
    <button
      type="button"
      data-dir={dir}
      disabled={paused || !!me.finishedAt}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        press(dir, x, y);
      }}
      onPointerUp={() => release(dir)}
      onPointerCancel={() => release(dir)}
      onLostPointerCapture={() => release(dir)}
      className={`brass flex items-center justify-center rounded-[10px] p-[3px] select-none active:scale-95 disabled:opacity-40 ${cls}`}
      style={{ touchAction: "none" }}
      aria-label={label}
    >
      <span className="dark-wood flex size-full items-center justify-center rounded-[8px] text-4xl text-gold-300">{label}</span>
    </button>
  );
  const open = me.progress >= MAZE.relicsToExit;
  return (
    <>
      <Banner>
        {me.finishedAt ? (
          <p className="title text-2xl text-burgundy-700">Tu es sorti du labyrinthe !</p>
        ) : frozen ? (
          <p className="title text-xl text-burgundy-700">Une acromantule ! Retour au départ…</p>
        ) : (
          <p className="text-lg leading-tight text-ink" data-pad-relics={me.progress}>
            Reliques : <b>{me.progress}</b>/{MAZE.relicsToExit} {open ? "· la porte du centre est ouverte !" : ""}
            <span className="block text-sm text-ink-soft italic">
              {me.stat} cases explorées · {Math.ceil(remaining / 1000)} s
            </span>
          </p>
        )}
      </Banner>
      <div className="flex min-h-0 flex-1 items-center justify-center gap-6 landscape:flex-row portrait:flex-col">
        <div className="grid size-[15rem] grid-cols-3 grid-rows-3 gap-2 tight:size-[13rem] short:size-[11rem]">
          <span />
          {arrow("up", 0, -1, "▲", "")}
          <span />
          {arrow("left", -1, 0, "◀", "")}
          <span className="flex items-center justify-center text-xs text-ivory-200/60 italic">maintenir</span>
          {arrow("right", 1, 0, "▶", "")}
          <span />
          {arrow("down", 0, 1, "▼", "")}
          <span />
        </div>
        <ActionButton
          name="revelio"
          label="Révélio"
          hint="passages secrets"
          color="#c9a45c"
          now={now}
          readyAt={me.readyA}
          disabled={paused || frozen || !!me.finishedAt}
          big
          onPress={() => act(connection, "revelio")}
        />
      </div>
    </>
  );
}

// ---------------------------------------------------------------- Bataille

function HousesPad({
  me,
  snapshot,
  connection,
  magic,
  remaining,
}: {
  me: PlayerView;
  snapshot: TournamentSnapshot;
  connection: TournamentConnection | null;
  magic: string;
  remaining: number;
}) {
  const now = useServerNow(connection, !snapshot.paused, 150);
  const stunned = me.stunUntil > now;
  const house = isHouseId(me.house) ? me.house : null;
  const bank = house ? (snapshot.bank[house] ?? 0) : 0;
  const members = snapshot.players.filter((p) => p.house === me.house).length || 1;
  const capturing = me.actionAt > now && !!me.status;
  const lastStun = useRef(me.stunUntil);
  useEffect(() => {
    if (me.stunUntil > lastStun.current) buzz([80, 40, 80]);
    lastStun.current = me.stunUntil;
  }, [me.stunUntil]);
  return (
    <>
      <Banner>
        {stunned ? (
          <p className="title text-xl text-burgundy-700">Stupéfixé !</p>
        ) : capturing ? (
          <p className="title text-xl text-burgundy-700">Capture en cours… reste dans le camp !</p>
        ) : (
          <p className="text-lg leading-tight text-ink" data-pad-carry={me.carry ? 1 : 0}>
            {me.carry ? "Tu portes une relique : rentre au camp !" : "Va chercher une relique au centre"}
            <span className="block text-sm text-ink-soft italic">
              {house ? HOUSES[house].name : "Ta maison"} : {bank} relique
              {bank > 1 ? "s" : ""} ({(bank / members).toFixed(1)} par sorcier) · {Math.ceil(remaining / 1000)} s
            </span>
          </p>
        )}
      </Banner>
      <div className="flex min-h-0 flex-1 flex-col-reverse gap-3 tight:gap-2 landscape:flex-row">
        <Joystick
          color={house ? houseAccent(house) : magic}
          disabled={snapshot.paused}
          onMove={(x, y) => connection?.sendMove(x, y)}
          className="min-h-[12rem] flex-1 rounded-[3px] border border-gold-600/25 bg-black/25 shadow-[inset_0_4px_18px_rgb(0_0_0/0.6)] short:min-h-0 tight:min-h-[9rem]"
        />
        <div className="flex shrink-0 items-center justify-center gap-3 landscape:w-[min(46%,18rem)] landscape:flex-wrap">
          <ActionButton
            name="defend"
            label="Protego"
            color="#7aa8d0"
            now={now}
            readyAt={me.readyB}
            disabled={snapshot.paused || stunned}
            onPress={() => act(connection, "defend")}
          />
          <ActionButton
            name="attack"
            label="Stupéfix"
            color="#3a6ad0"
            now={now}
            readyAt={me.readyA}
            disabled={snapshot.paused || stunned}
            big
            onPress={() => act(connection, "attack")}
          />
          <ActionButton
            name="capture"
            label="Capturer"
            hint="camp adverse"
            color="#c9a45c"
            now={now}
            readyAt={me.readyC}
            disabled={snapshot.paused || stunned || me.carry}
            onPress={() => act(connection, "capture")}
          />
        </div>
      </div>
    </>
  );
}

// ---------------------------------------------------------------- résultats

function ArenaResult({ me, snapshot }: { me: PlayerView; snapshot: TournamentSnapshot }) {
  const winner = snapshot.players.find((p) => p.id === snapshot.winnerId);
  const house = isHouseId(me.house) ? HOUSES[me.house] : null;
  const won = winner?.id === me.id;
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center" data-arena-result={me.place}>
      <p className="smallcaps text-gold-400">Fin de l&apos;épreuve</p>
      <h2 className="title text-gilded text-5xl short:text-3xl">{won ? "Victoire !" : winner ? `${winner.nickname} l'emporte` : "Épreuve terminée"}</h2>
      {me.place > 0 && (
        <div className="parchment w-full max-w-sm rounded-[2px] px-5 py-4">
          <p className="font-serif text-5xl font-semibold text-burgundy-700">{me.place === 1 ? "1re" : `${me.place}e`} place</p>
          <p className="mt-1 text-lg text-ink-soft italic">{me.summary}</p>
          <p className="mt-2 font-serif text-3xl font-semibold text-ink">+{me.gamePoints} points</p>
          <p className="text-base text-ink-soft">Total : {me.score} points</p>
          {house && (
            <p className="mt-1 text-lg" style={{ color: house.primary }}>
              {house.name} : {snapshot.housePoints[house.id] ?? 0} points
            </p>
          )}
        </div>
      )}
      <p className="text-base text-ivory-200 italic">Retour dans la Grande Salle dans quelques instants…</p>
    </div>
  );
}
