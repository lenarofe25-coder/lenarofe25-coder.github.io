/**
 * Rangée de hautes fenêtres en ogive à vitraux sertis de plomb, dans des encadrements de pierre,
 * séparées par des piliers. Un clair de lune froid filtre à travers le verre.
 */
export function GothicWindows({ count = 6, className = "" }: { count?: number; className?: string }) {
  const W = 100;
  return (
    <svg aria-hidden className={className} viewBox={`0 0 ${count * W} 240`} preserveAspectRatio="xMidYMax meet">
      <defs>
        <linearGradient id="gw-glass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5d6a80" stopOpacity="0.75" />
          <stop offset="0.6" stopColor="#2c3342" stopOpacity="0.7" />
          <stop offset="1" stopColor="#1a1c22" stopOpacity="0.8" />
        </linearGradient>
        <linearGradient id="gw-pillar" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#1a1612" />
          <stop offset="0.35" stopColor="#4a4036" />
          <stop offset="0.6" stopColor="#3a3229" />
          <stop offset="1" stopColor="#15120e" />
        </linearGradient>
        {/* Losanges de plomb */}
        <pattern id="gw-lead" width="8" height="12" patternUnits="userSpaceOnUse">
          <path d="M 0 6 L 4 0 L 8 6 L 4 12 Z" fill="none" stroke="#14110e" strokeWidth="0.7" />
        </pattern>
      </defs>
      {Array.from({ length: count }, (_, i) => {
        const x = i * W + 30;
        const arch = `M ${x} 240 V 70 Q ${x} 20 ${x + 20} 8 Q ${x + 40} 20 ${x + 40} 70 V 240 Z`;
        return (
          <g key={i}>
            {/* Encadrement de pierre */}
            <path d={`M ${x - 6} 240 V 68 Q ${x - 6} 14 ${x + 20} 0 Q ${x + 46} 14 ${x + 46} 68 V 240 Z`} fill="#3b332b" stroke="#0e0c0a" strokeWidth="1.5" />
            <path d={arch} fill="url(#gw-glass)" />
            <path d={arch} fill="url(#gw-lead)" opacity="0.8" />
            {/* Meneaux et remplage */}
            <path d={`M ${x + 20} 10 V 240 M ${x} 110 H ${x + 40} M ${x} 175 H ${x + 40}`} stroke="#2a241e" strokeWidth="3" />
            <circle cx={x + 20} cy={50} r={9} fill="none" stroke="#2a241e" strokeWidth="3" />
            <path d={arch} fill="none" stroke="#14110e" strokeWidth="2" />
            {/* Pilier entre deux fenêtres */}
            {i < count - 1 && <rect x={x + 62} y={0} width={16} height={240} fill="url(#gw-pillar)" />}
          </g>
        );
      })}
    </svg>
  );
}
