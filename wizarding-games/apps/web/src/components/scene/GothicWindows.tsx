/** Rangée de hautes fenêtres en ogive, éclairées par la lune. */
export function GothicWindows({ count = 6, className = "" }: { count?: number; className?: string }) {
  return (
    <svg aria-hidden className={className} viewBox={`0 0 ${count * 100} 240`} preserveAspectRatio="xMidYMax meet">
      <defs>
        <linearGradient id="gw-glass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3b4f8c" stopOpacity="0.55" />
          <stop offset="1" stopColor="#141b38" stopOpacity="0.2" />
        </linearGradient>
      </defs>
      {Array.from({ length: count }, (_, i) => {
        const x = i * 100 + 30;
        return (
          <g key={i}>
            <path d={`M ${x} 240 V 70 Q ${x} 20 ${x + 20} 8 Q ${x + 40} 20 ${x + 40} 70 V 240 Z`} fill="url(#gw-glass)" stroke="#6d6a78" strokeOpacity="0.35" strokeWidth="3" />
            <path d={`M ${x + 20} 12 V 240 M ${x} 110 H ${x + 40} M ${x} 170 H ${x + 40}`} stroke="#6d6a78" strokeOpacity="0.3" strokeWidth="2" />
            <circle cx={x + 20} cy={52} r={8} fill="none" stroke="#6d6a78" strokeOpacity="0.35" strokeWidth="2" />
          </g>
        );
      })}
    </svg>
  );
}
