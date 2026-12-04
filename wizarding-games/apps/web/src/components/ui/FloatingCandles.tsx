/** Bougies flottantes de la Grande Salle (pur décor, CSS uniquement). */
const CANDLES = [
  { left: "6%", top: "12%", delay: "0s", scale: 0.9 },
  { left: "14%", top: "28%", delay: "1.2s", scale: 0.7 },
  { left: "23%", top: "9%", delay: "2.4s", scale: 1 },
  { left: "35%", top: "20%", delay: "0.6s", scale: 0.6 },
  { left: "64%", top: "14%", delay: "1.8s", scale: 0.8 },
  { left: "74%", top: "26%", delay: "0.3s", scale: 0.65 },
  { left: "83%", top: "10%", delay: "2.9s", scale: 1 },
  { left: "92%", top: "22%", delay: "1.5s", scale: 0.75 },
];

export function FloatingCandles({ dim = false }: { dim?: boolean }) {
  return (
    <div
      aria-hidden
      className={`pointer-events-none absolute inset-0 overflow-hidden ${dim ? "opacity-40" : ""}`}
    >
      {CANDLES.map((c, i) => (
        <div key={i} className="absolute animate-float" style={{ left: c.left, top: c.top, animationDelay: c.delay }}>
          <div style={{ transform: `scale(${c.scale})` }} className="flex flex-col items-center">
            <div className="h-5 w-2.5 animate-flicker rounded-[50%_50%_40%_40%] bg-gradient-to-t from-amber-500 via-amber-200 to-white shadow-[0_0_24px_8px_rgb(251_191_36/0.35)]" />
            <div className="h-0.5 w-0.5 bg-stone-800" />
            <div className="h-14 w-3.5 rounded-sm bg-gradient-to-r from-ivory-200 via-ivory-50 to-ivory-200 shadow-[0_0_14px_rgb(251_191_36/0.25)]" />
          </div>
        </div>
      ))}
    </div>
  );
}
