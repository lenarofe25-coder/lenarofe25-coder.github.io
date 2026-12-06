import type { Activity, ActivityKind } from "./types";

/** Teintes « encre » plus soutenues pour les graphiques (validées pour le daltonisme). */
const CHART: Record<Exclude<ActivityKind, "custom">, string> = {
  reading: "#D9688F",
  english: "#8466C2",
  knitting: "#4A8043",
  study: "#C48A2A",
};
/** Teintes de texte lisibles sur fond crème. */
const TEXT: Record<Exclude<ActivityKind, "custom">, string> = {
  reading: "#A2506B",
  english: "#6A5491",
  knitting: "#4E6A46",
  study: "#8C6838",
};

function darken(hex: string, amt = 0.35) {
  const n = parseInt(hex.replace("#", ""), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const f = (c: number) => Math.round(c * (1 - amt)).toString(16).padStart(2, "0");
  return `#${f(r)}${f(g)}${f(b)}`;
}

export const chartColor = (a?: Pick<Activity, "kind" | "color">) =>
  !a ? "#B5A493" : a.kind === "custom" ? darken(a.color, 0.25) : CHART[a.kind];
export const textColor = (a?: Pick<Activity, "kind" | "color">) =>
  !a ? "#8f7d6e" : a.kind === "custom" ? darken(a.color, 0.45) : TEXT[a.kind];

export const PALETTE = ["#DCAEBB", "#C7B7D8", "#A9B9A1", "#E2C9A4", "#B9C9E0", "#D7B4A6", "#BFC9B0", "#E8C6D0", "#CDBBA7", "#B8A9C9"];

export const COVER_COLORS = ["#DCAEBB", "#C7B7D8", "#A9B9A1", "#E2C9A4", "#D7B4A6", "#B9C9E0", "#705D4C", "#E8D5C4"];
