import { seeded } from "./random";

/**
 * Plafond enchanté de la Grande Salle : ciel de nuit voilé, aux teintes naturelles
 * (ardoise, brume), étoiles discrètes et longs nuages gris qui dérivent lentement.
 */
export function EnchantedCeiling({ stars = 140, className = "" }: { stars?: number; className?: string }) {
  const rnd = seeded(7);
  const points = Array.from({ length: stars }, () => ({
    x: Math.round(rnd() * 10000) / 100,
    y: Math.round(rnd() * rnd() * 10000) / 100,
    r: Math.round((rnd() * 1.1 + 0.3) * 100) / 100,
    d: Math.round((rnd() * 5 + 3) * 10) / 10,
    delay: Math.round(rnd() * 50) / 10,
  }));
  return (
    <div aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      <div className="absolute inset-0 bg-[linear-gradient(180deg,#0d1018_0%,#161a24_40%,#231f22_75%,#2a2119_100%)]" />
      <svg className="absolute inset-0 h-full w-full" preserveAspectRatio="none">
        {points.map((p, i) => (
          <circle
            key={i}
            cx={`${p.x}%`}
            cy={`${p.y}%`}
            r={p.r}
            fill="#f3ead2"
            opacity="0.75"
            style={{ animation: `twinkle ${p.d}s ease-in-out ${p.delay}s infinite` }}
          />
        ))}
      </svg>
      {[0, 1, 2, 3].map((i) => (
        <div
          key={i}
          className="absolute h-[16%] w-[55%] rounded-[50%] bg-[radial-gradient(ellipse,rgb(150_145_150/0.16),transparent_70%)] blur-lg"
          style={{ top: `${6 + i * 13}%`, animation: `drift ${90 + i * 30}s linear ${-i * 40}s infinite` }}
        />
      ))}
    </div>
  );
}
