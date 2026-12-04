import { HOUSES, type HouseId } from "@wg/shared";

/** Éclaircit (amount > 0) ou assombrit (amount < 0) une couleur hexadécimale. */
export function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number) => Math.round(amount >= 0 ? c + (255 - c) * amount : c * (1 + amount));
  const r = mix((n >> 16) & 255);
  const g = mix((n >> 8) & 255);
  const b = mix(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

/** Identifiant SVG sûr à partir de useId() (qui contient des « : »). */
export function svgId(id: string, suffix: string): string {
  return `${id.replace(/[^a-zA-Z0-9_-]/g, "")}-${suffix}`;
}

/** Couleur la plus claire d'une maison : lisible sur fond sombre (le noir de Poufsouffle ne l'est pas). */
export function houseAccent(house: HouseId): string {
  const h = HOUSES[house];
  const lum = (hex: string) => {
    const n = parseInt(hex.slice(1), 16);
    return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  };
  return lum(h.primary) > lum(h.secondary) ? h.primary : h.secondary;
}
