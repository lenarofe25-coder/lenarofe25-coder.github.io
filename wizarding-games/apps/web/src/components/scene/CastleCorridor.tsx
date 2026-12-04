/**
 * Couloir du château : voûtes en ogive qui s'enfoncent vers la lumière de la Grande Salle,
 * torches murales vacillantes, dallage. Décor plein écran (SVG, mise à l'échelle « cover »).
 */

const VX = 800;
const VY = 470;

/** Arc en ogive centré sur le point de fuite, à l'échelle k. */
function archPath(k: number): string {
  const w = 760 * k;
  const top = VY - 560 * k;
  const spring = VY - 230 * k;
  const bottom = VY + 430 * k;
  const l = VX - w / 2;
  const r = VX + w / 2;
  return `M ${l} ${bottom} V ${spring} Q ${l} ${top + 120 * k} ${VX} ${top} Q ${r} ${top + 120 * k} ${r} ${spring} V ${bottom} Z`;
}

const ARCHES = [1.25, 0.86, 0.6, 0.42, 0.3, 0.21];

function Torch({ x, y, s, side, delay }: { x: number; y: number; s: number; side: 1 | -1; delay: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s * side} ${s})`}>
      <ellipse cx="18" cy="-40" rx="160" ry="190" fill="url(#cc-torchlight)" style={{ animation: `flicker 2.6s ease-in-out ${delay}s infinite`, transformOrigin: "18px -40px" }} />
      {/* support de fer */}
      <path d="M -6 -8 H 8 L 22 -26 M 8 -8 L 8 24 M 0 24 H 16" stroke="#1a1714" strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M 14 -26 H 30 L 27 -12 H 17 Z" fill="#2a241e" stroke="#0e0c0a" strokeWidth="2" />
      {/* flamme */}
      <g style={{ animation: `flicker 1.4s ease-in-out ${delay}s infinite`, transformOrigin: "22px -30px" }}>
        <path d="M 22 -78 Q 36 -50 31 -36 Q 28 -27 22 -27 Q 15 -27 13 -36 Q 10 -50 22 -78 Z" fill="#ff9a32" />
        <path d="M 22 -62 Q 29 -46 27 -38 Q 25 -31 22 -31 Q 18 -31 17 -38 Q 16 -46 22 -62 Z" fill="#ffd27a" />
        <path d="M 22 -50 Q 25 -42 24 -37 Q 23 -34 22 -34 Q 20 -34 20 -37 Q 19 -42 22 -50 Z" fill="#fff4d6" />
      </g>
    </g>
  );
}

export function CastleCorridor({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" className={`pointer-events-none absolute inset-0 h-full w-full ${className}`} aria-hidden>
      <defs>
        <pattern id="cc-stone" width="720" height="360" patternUnits="userSpaceOnUse">
          <image href="/textures/stone.svg" width="720" height="360" />
        </pattern>
        {/* Même pierre, rapetissée avec la distance (perspective) */}
        {ARCHES.map((k) => (
          <pattern key={k} id={`cc-stone-${k}`} width="720" height="360" patternUnits="userSpaceOnUse" patternTransform={`translate(${VX} ${VY}) scale(${k}) translate(${-VX} ${-VY})`}>
            <image href="/textures/stone.svg" width="720" height="360" />
          </pattern>
        ))}
        <radialGradient id="cc-halllight" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffa44a" stopOpacity="0.32" />
          <stop offset="1" stopColor="#ffa44a" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="cc-hall" cx="0.5" cy="0.55" r="0.6">
          <stop offset="0" stopColor="#ffd9a0" />
          <stop offset="0.35" stopColor="#e7953e" />
          <stop offset="1" stopColor="#5a2a0c" />
        </radialGradient>
        <radialGradient id="cc-torchlight" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffb25a" stopOpacity="0.45" />
          <stop offset="1" stopColor="#ffb25a" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="cc-vignette" cx="0.5" cy="0.5" r="0.75">
          <stop offset="0.45" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.85" />
        </radialGradient>
        <linearGradient id="cc-floor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0.2" />
          <stop offset="1" stopColor="#000" stopOpacity="0.75" />
        </linearGradient>
      </defs>

      <rect width="1600" height="900" fill="url(#cc-stone)" />
      <rect width="1600" height="900" fill="#0c0906" opacity="0.35" />

      {/* Voûtes successives : chaque arc plus lointain est plus sombre, sauf la lueur du fond */}
      {ARCHES.map((k, i) => (
        <g key={k}>
          {/* Intrados : bande de pierre de l'arc, éclairée sur son bord intérieur */}
          <path d={`${archPath(k * 1.1)} ${archPath(k)}`} fillRule="evenodd" fill={`url(#cc-stone-${k})`} />
          <path d={`${archPath(k * 1.1)} ${archPath(k)}`} fillRule="evenodd" fill="#000" opacity={0.15 + i * 0.1} />
          <path d={archPath(k)} fill="none" stroke="#a08a68" strokeOpacity={0.3} strokeWidth={2.5 * k} />
          <path d={archPath(k * 1.1)} fill="none" stroke="#000" strokeOpacity={0.7} strokeWidth={5 * k} />
          {/* Murs au-delà de l'arc */}
          <path d={archPath(k)} fill={`url(#cc-stone-${ARCHES[Math.min(i + 1, ARCHES.length - 1)]})`} />
          <path d={archPath(k)} fill="#050403" opacity={0.3 + i * 0.09} />
        </g>
      ))}
      {/* Porte de la Grande Salle, au bout du couloir */}
      <path d={archPath(0.15)} fill="url(#cc-hall)" />
      <ellipse cx={VX} cy={VY + 20} rx="520" ry="380" fill="url(#cc-halllight)" />

      {/* Dallage */}
      <path d={`M 0 900 L ${VX - 120} ${VY + 64} H ${VX + 120} L 1600 900 Z`} fill="#1a140e" />
      <path d={`M 0 900 L ${VX - 120} ${VY + 64} H ${VX + 120} L 1600 900 Z`} fill="url(#cc-stone-0.3)" opacity="0.35" />
      <path d={`M 0 900 L ${VX - 120} ${VY + 64} H ${VX + 120} L 1600 900 Z`} fill="url(#cc-floor)" />
      {[-3, -2, -1, 0, 1, 2, 3].map((n) => (
        <path key={n} d={`M ${VX + n * 34} ${VY + 64} L ${VX + n * 420} 900`} stroke="#000" strokeOpacity="0.4" strokeWidth="2" />
      ))}
      {[0.12, 0.28, 0.5, 0.8].map((t) => (
        <path key={t} d={`M ${VX - 120 - t * 680} ${VY + 64 + t * 366} H ${VX + 120 + t * 680}`} stroke="#000" strokeOpacity="0.35" strokeWidth="2" />
      ))}
      <path d={`M ${VX - 120} ${VY + 64} L 0 900 M ${VX + 120} ${VY + 64} L 1600 900`} stroke="#000" strokeOpacity="0.6" strokeWidth="4" />

      {/* Torches */}
      <Torch x={250} y={420} s={1.35} side={1} delay={0} />
      <Torch x={1350} y={420} s={1.35} side={-1} delay={0.7} />
      <Torch x={520} y={440} s={0.75} side={1} delay={0.3} />
      <Torch x={1080} y={440} s={0.75} side={-1} delay={1.1} />
      <Torch x={660} y={455} s={0.45} side={1} delay={0.5} />
      <Torch x={940} y={455} s={0.45} side={-1} delay={0.9} />

      <rect width="1600" height="900" fill="url(#cc-vignette)" />
    </svg>
  );
}
