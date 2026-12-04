import { seeded } from "./random";

/** Plafond enchanté de la Grande Salle : ciel nocturne étoilé, nuages qui dérivent. */
export function EnchantedCeiling({ stars = 140, className = "" }: { stars?: number; className?: string }) {
  const rnd = seeded(7);
  const points = Array.from({ length: stars }, () => ({
    x: rnd() * 100,
    y: rnd() * 100,
    r: rnd() * 1.6 + 0.4,
    d: rnd() * 4 + 2,
    delay: rnd() * 5,
  }));
  return (
    <div aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,#26315e_0%,#0d1330_45%,#05070f_100%)]" />
      <svg className="absolute inset-0 h-full w-full" preserveAspectRatio="none">
        {points.map((p, i) => (
          <circle
            key={i}
            cx={`${p.x}%`}
            cy={`${p.y}%`}
            r={p.r}
            fill="#fff8dc"
            style={{ animation: `twinkle ${p.d}s ease-in-out ${p.delay}s infinite` }}
          />
        ))}
      </svg>
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="absolute h-[14%] w-[45%] rounded-full bg-[radial-gradient(ellipse,rgb(160_170_210/0.18),transparent_70%)] blur-md"
          style={{ top: `${10 + i * 18}%`, animation: `drift ${70 + i * 25}s linear ${-i * 30}s infinite` }}
        />
      ))}
    </div>
  );
}
