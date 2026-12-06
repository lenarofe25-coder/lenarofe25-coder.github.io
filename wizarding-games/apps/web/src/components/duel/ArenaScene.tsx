import { ARENA, HOUSE_IDS } from "@wg/shared";
import { memo } from "react";
import { GothicWindows } from "@/components/scene/GothicWindows";
import { HouseBanner } from "@/components/scene/HouseBanner";
import { seeded } from "@/components/scene/random";

/** Haut du sol de la salle de duel (le mur du fond s'arrête là). */
export const ARENA_FLOOR_TOP = ARENA.floor.minY - 50;

/** Torche murale : support de fer, flamme vivante et halo sur la pierre. */
function Torch({ x, y }: { x: number; y: number }) {
  return (
    <div className="absolute" style={{ left: x - 60, top: y - 70, width: 120, height: 170 }}>
      <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_50%_35%,rgb(255_160_60/0.35),transparent_65%)] animate-flicker" />
      <div className="absolute left-1/2 top-[48px] h-[26px] w-[16px] -translate-x-1/2 animate-flicker rounded-[50%_50%_40%_40%] bg-[radial-gradient(circle_at_50%_75%,#fff6d0,#ffb347_45%,#e0561c_75%,transparent_80%)] shadow-[0_0_24px_10px_rgb(255_140_50/0.45)]" />
      <div className="absolute left-1/2 top-[72px] h-[34px] w-[14px] -translate-x-1/2 rounded-b-[4px] bg-[linear-gradient(90deg,#2a1d12,#5a4128_45%,#24180e)]" />
      <div className="absolute left-1/2 top-[102px] h-[6px] w-[40px] -translate-x-1/2 rounded-[2px] bg-[#1b1510] shadow-[0_2px_0_#3a2c1d]" />
    </div>
  );
}

/** Particules de poussière qui flottent dans les rais de lune. */
function Dust() {
  const rnd = seeded(77);
  const motes = Array.from({ length: 46 }, () => ({ x: rnd() * 1500 + 50, y: rnd() * 420 + 380, d: rnd() * 9 + 9, delay: -rnd() * 18, dx: (rnd() - 0.5) * 120, s: rnd() * 2.5 + 1.5 }));
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      {motes.map((m, i) => (
        <span
          key={i}
          className="absolute rounded-full bg-[#fff1cf]"
          style={{ left: m.x, top: m.y, width: m.s, height: m.s, boxShadow: "0 0 6px 1px rgb(255 235 190 / 0.5)", ["--dx" as string]: `${m.dx}px`, animation: `dust ${m.d}s linear ${m.delay}s infinite` }}
        />
      ))}
    </div>
  );
}

/**
 * Salle de duel de Poudlard : voûte de pierre, hautes fenêtres où entre la lune, torches,
 * bannières des quatre maisons, et au sol un grand cercle de duel gravé de runes.
 * Les piliers sont dessinés à part (ils passent devant ou derrière les sorciers selon la profondeur).
 */
function ArenaSceneView() {
  const top = ARENA_FLOOR_TOP;
  return (
    <div aria-hidden className="absolute inset-0 overflow-hidden bg-[#0b0908]">
      {/* Voûte et mur du fond */}
      <div
        className="absolute inset-x-0 top-0"
        style={{
          height: top,
          backgroundColor: "#1a1714",
          backgroundImage:
            "linear-gradient(180deg, rgb(6 5 8 / 0.96) 0%, rgb(14 12 14 / 0.6) 30%, rgb(0 0 0 / 0) 62%, rgb(0 0 0 / 0.65) 100%), radial-gradient(ellipse 50% 70% at 50% 100%, rgb(255 165 80 / 0.12), transparent 70%), url(/textures/stone.svg)",
          backgroundSize: "auto, auto, 480px 240px",
        }}
      />
      {/* Arcs de la voûte */}
      <svg className="absolute inset-x-0 top-0" width="1600" height="160" viewBox="0 0 1600 160">
        {Array.from({ length: 5 }, (_, i) => (
          <path key={i} d={`M ${i * 320} 160 Q ${i * 320 + 160} -40 ${i * 320 + 320} 160`} fill="none" stroke="#2c2621" strokeWidth="18" opacity="0.9" />
        ))}
      </svg>
      <div className="absolute inset-x-[150px]" style={{ top: 120, height: top - 150 }}>
        <GothicWindows count={5} className="h-full w-full" />
      </div>
      {/* Rais de lune qui tombent des fenêtres sur le sol */}
      {[0, 1, 2, 3, 4].map((i) => (
        <div
          key={i}
          className="pointer-events-none absolute"
          style={{
            left: 210 + i * 262,
            top: 160,
            width: 150,
            height: 700,
            transform: "skewX(-14deg)",
            transformOrigin: "top",
            background: "linear-gradient(180deg, rgb(170 200 255 / 0.12), rgb(170 200 255 / 0.05) 60%, transparent)",
            animation: `light-shaft ${7 + i}s ease-in-out ${-i * 1.3}s infinite`,
            mixBlendMode: "screen",
          }}
        />
      ))}
      {[150, 410, 670, 930, 1190, 1450].map((x) => (
        <Torch key={x} x={x} y={top - 160} />
      ))}
      {/* Bannières des maisons */}
      <div className="absolute top-[-14px] flex justify-between" style={{ left: 300, width: 1000 }}>
        {HOUSE_IDS.map((h) => (
          <HouseBanner key={h} house={h} className="h-[200px]" />
        ))}
      </div>

      {/* Sol dallé en perspective */}
      <div className="absolute inset-x-0 bottom-0 overflow-hidden bg-[#14100c]" style={{ top, perspective: 540, perspectiveOrigin: "50% 0%" }}>
        <div
          className="absolute"
          style={{
            left: "-60%",
            width: "220%",
            top: 0,
            height: 1500,
            transformOrigin: "50% 0%",
            transform: "rotateX(62deg)",
            backgroundImage: "url(/textures/stone.svg)",
            backgroundSize: "300px 150px",
            filter: "brightness(0.78) sepia(0.3)",
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgb(0 0 0 / 0.78) 0%, rgb(0 0 0 / 0.15) 30%, rgb(0 0 0 / 0.45) 100%), radial-gradient(ellipse 60% 70% at 50% 45%, rgb(255 180 100 / 0.13), transparent 70%)",
          }}
        />
      </div>
      {/* Cercle de duel gravé dans la pierre, ses runes luisent doucement */}
      <svg className="absolute inset-0" width="1600" height="900" viewBox="0 0 1600 900">
        <defs>
          <radialGradient id="arena-ring" cx="50%" cy="50%" r="50%">
            <stop offset="0.8" stopColor="#e9c46a" stopOpacity="0" />
            <stop offset="0.97" stopColor="#e9c46a" stopOpacity="0.16" />
            <stop offset="1" stopColor="#e9c46a" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse cx={ARENA.center.x} cy={ARENA.center.y} rx={660} ry={222} fill="url(#arena-ring)" />
        <g style={{ animation: "rune-glow 5s ease-in-out infinite" }}>
          <ellipse cx={ARENA.center.x} cy={ARENA.center.y} rx={640} ry={212} fill="none" stroke="#d9b45a" strokeWidth="3" strokeOpacity="0.55" />
          <ellipse cx={ARENA.center.x} cy={ARENA.center.y} rx={610} ry={200} fill="none" stroke="#d9b45a" strokeWidth="1.5" strokeOpacity="0.45" strokeDasharray="14 10 4 10" />
          <ellipse cx={ARENA.center.x} cy={ARENA.center.y} rx={150} ry={50} fill="none" stroke="#d9b45a" strokeWidth="2" strokeOpacity="0.4" />
          {Array.from({ length: 16 }, (_, i) => {
            const a = (i / 16) * Math.PI * 2;
            const x = ARENA.center.x + Math.cos(a) * 625;
            const y = ARENA.center.y + Math.sin(a) * 206;
            return <path key={i} d={`M ${x - 7} ${y} L ${x} ${y - 5} L ${x + 7} ${y} L ${x} ${y + 5} Z`} fill="#f0d488" opacity="0.6" />;
          })}
        </g>
      </svg>
      <Dust />
      {/* Vignette : les bords de la salle se perdent dans l'ombre */}
      <div className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(ellipse 75% 70% at 50% 58%, transparent 55%, rgb(0 0 0 / 0.75) 100%)" }} />
    </div>
  );
}

export const ArenaScene = memo(ArenaSceneView);

/**
 * Socle de pierre surmonté d'un brasero, ancré au sol à sa position de collision : il arrête les sorts
 * (qui volent à hauteur de baguette) et les sorciers. Assez bas pour ne jamais cacher une tête ;
 * son ordre d'affichage suit la profondeur.
 */
export function ArenaPillar({ x, y, r }: { x: number; y: number; r: number }) {
  const scale = arenaDepthScale(y);
  const w = r * 2.4;
  const h = 150;
  return (
    <div aria-hidden className="pointer-events-none absolute origin-bottom" style={{ left: x - w / 2, top: y - h, width: w, height: h, transform: `scale(${scale})`, zIndex: Math.round(y) }}>
      <div className="absolute inset-x-[-10px] bottom-[-10px] h-6 rounded-[50%] bg-black/60 blur-[4px]" />
      {/* Halo du feu sur la pierre alentour */}
      <div className="absolute top-[-70px] left-1/2 size-[220px] -translate-x-1/2 animate-flicker rounded-full bg-[radial-gradient(circle,rgb(255_150_60/0.28),transparent_65%)]" />
      <div
        className="absolute inset-x-[6px] bottom-0 top-[34px]"
        style={{
          backgroundImage: "linear-gradient(90deg, rgb(0 0 0 / 0.65), rgb(255 220 170 / 0.16) 35%, rgb(0 0 0 / 0.1) 55%, rgb(0 0 0 / 0.72)), url(/textures/stone.svg)",
          backgroundSize: "auto, 200px 100px",
          backgroundColor: "#3a332c",
        }}
      />
      <div className="absolute inset-x-[-4px] top-[26px] h-[14px] rounded-[2px] bg-[linear-gradient(180deg,#6a5e50,#2d2620)] shadow-[0_6px_10px_rgb(0_0_0/0.6)]" />
      <div className="absolute inset-x-[-6px] bottom-0 h-[16px] rounded-[2px] bg-[linear-gradient(180deg,#4e463d,#221c17)]" />
      {/* Brasero : coupe de fer et flammes */}
      <div className="absolute top-[12px] left-1/2 h-[16px] w-[64%] -translate-x-1/2 rounded-b-[50%] bg-[linear-gradient(180deg,#3b3029,#120d0a)] shadow-[inset_0_2px_0_#6b5843]" />
      <div className="absolute top-[-22px] left-1/2 h-[40px] w-[44%] -translate-x-1/2 animate-flicker rounded-[50%_50%_40%_40%] bg-[radial-gradient(circle_at_50%_80%,#fff3c8,#ffb347_40%,#e0561c_70%,transparent_78%)] shadow-[0_0_30px_12px_rgb(255_140_50/0.4)]" />
    </div>
  );
}

/** Échelle de profondeur : un sorcier au fond de la salle paraît plus petit. */
export function arenaDepthScale(y: number): number {
  const { minY, maxY } = ARENA.floor;
  return 0.74 + 0.42 * ((y - minY) / (maxY - minY));
}
