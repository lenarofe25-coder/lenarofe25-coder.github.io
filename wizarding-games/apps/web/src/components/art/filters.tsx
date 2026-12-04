/**
 * Filtres SVG partagés : métal coulé en relief (emblèmes) et étoffe tissée (champs, bannières).
 * Ils donnent de la matière aux dessins vectoriels sans recourir aux dégradés brillants.
 */

export type Metal = "gold" | "silver" | "bronze" | "iron";

const RAMPS: Record<Metal, [string, string, string]> = {
  gold: ["#3e2606", "#b38535", "#f0d690"],
  silver: ["#22282c", "#8e979e", "#eef1f2"],
  bronze: ["#33200c", "#9c6a33", "#e6b97c"],
  iron: ["#0b0a09", "#3a352f", "#d9cfbb"],
};

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

/** Métal en relief : niveaux de gris → teinte du métal, puis éclairage rasant (haut gauche). */
export function MetalFilter({ id, metal, relief = 2.2 }: { id: string; metal: Metal; relief?: number }) {
  const [d, m, l] = RAMPS[metal].map(hex) as [number[], number[], number[]];
  const table = (c: number) => `${d[c]} ${m[c]} ${l[c]}`;
  return (
    <filter id={id} x="-10%" y="-10%" width="120%" height="125%" colorInterpolationFilters="sRGB">
      <feColorMatrix type="saturate" values="0" result="gray" />
      <feComponentTransfer in="gray" result="tint">
        <feFuncR type="table" tableValues={table(0)} />
        <feFuncG type="table" tableValues={table(1)} />
        <feFuncB type="table" tableValues={table(2)} />
      </feComponentTransfer>
      <feGaussianBlur in="SourceAlpha" stdDeviation="1.1" result="bump" />
      <feSpecularLighting in="bump" surfaceScale={relief} specularConstant="0.75" specularExponent="16" lightingColor="#fff3d6" result="spec">
        <feDistantLight azimuth="225" elevation="42" />
      </feSpecularLighting>
      <feComposite in="spec" in2="SourceAlpha" operator="in" result="specIn" />
      <feComposite in="tint" in2="specIn" operator="arithmetic" k1="0" k2="1" k3="0.55" k4="0" result="lit" />
      <feOffset in="SourceAlpha" dx="0.8" dy="1.4" result="off" />
      <feGaussianBlur in="off" stdDeviation="0.9" result="shadow" />
      <feColorMatrix in="shadow" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.7 0" result="shadowDark" />
      <feMerge>
        <feMergeNode in="shadowDark" />
        <feMergeNode in="lit" />
      </feMerge>
    </filter>
  );
}

/** Étoffe : grain tissé et légères irrégularités, appliqué par-dessus une couleur unie. */
export function ClothFilter({ id, strength = 0.32 }: { id: string; strength?: number }) {
  return (
    <filter id={id} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.9 0.35" numOctaves="2" seed="4" result="weave" />
      <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="3" seed="9" result="blotch" />
      <feComposite in="weave" in2="blotch" operator="arithmetic" k1="0" k2="0.6" k3="0.6" k4="-0.35" result="noise" />
      <feColorMatrix in="noise" type="saturate" values="0" result="grayNoise" />
      <feComposite in="SourceGraphic" in2="grayNoise" operator="arithmetic" k1={strength * 2} k2={1 - strength} k3="0" k4="0" result="mix" />
      <feComposite in="mix" in2="SourceAlpha" operator="in" />
    </filter>
  );
}
