/**
 * Jetons de design REVYA.
 *
 * Direction : « papier et encre ». Un fond chaud et mat, une encre presque noire,
 * un seul accent vermillon réservé à l'action et à la progression. Les couleurs de
 * maîtrise sont désaturées pour rester lisibles sans faire « jeu pour enfants ».
 */

export type Palette = {
  bg: string;
  surface: string;
  surfaceAlt: string;
  ink: string;
  inkSoft: string;
  muted: string;
  line: string;
  lineStrong: string;
  accent: string;
  accentInk: string; // texte posé sur l'accent
  accentSoft: string;
  /** « Nouvelle » = piste vide (neutre), pas une teinte de catégorie. Les trois autres sont validées
   *  (écart daltonisme ΔE ≥ 19, contraste ≥ 3:1 sauf l'ocre clair, toujours doublé d'un libellé). */
  stageNew: string;
  stageLearning: string;
  stageConsolidating: string;
  stageMastered: string;
  danger: string;
  dangerSoft: string;
  overlay: string;
};

export const light: Palette = {
  bg: '#F4F1EA',
  surface: '#FBFAF6',
  surfaceAlt: '#ECE8DE',
  ink: '#16161C',
  inkSoft: '#3A3A42',
  muted: '#74727A',
  line: '#E2DDD1',
  lineStrong: '#CFC8B8',
  accent: '#F0532A',
  accentInk: '#FFFFFF',
  accentSoft: '#FBE1D7',
  stageNew: '#D3CEC3',
  stageLearning: '#C7841A',
  stageConsolidating: '#3A6FC4',
  stageMastered: '#2E8B57',
  danger: '#B83A2B',
  dangerSoft: '#F5DCD7',
  overlay: 'rgba(22,22,28,0.45)',
};

export const dark: Palette = {
  bg: '#0F0F12',
  surface: '#18181D',
  surfaceAlt: '#222228',
  ink: '#F2EFE8',
  inkSoft: '#D2CFC8',
  muted: '#8E8B93',
  line: '#2A2A31',
  lineStrong: '#3A3A42',
  accent: '#FF6A3D',
  accentInk: '#140B07',
  accentSoft: '#3A1E15',
  stageNew: '#3F3E45',
  stageLearning: '#C98A22',
  stageConsolidating: '#5B8FE6',
  stageMastered: '#43B06F',
  danger: '#E2604F',
  dangerSoft: '#3A1B17',
  overlay: 'rgba(0,0,0,0.6)',
};

export const fonts = {
  display: 'InstrumentSerif_400Regular',
  displayItalic: 'InstrumentSerif_400Regular_Italic',
  regular: 'Geist_400Regular',
  medium: 'Geist_500Medium',
  semibold: 'Geist_600SemiBold',
  bold: 'Geist_700Bold',
} as const;

/** Échelle typographique (taille / interlignage). */
export const type = {
  hero: { fontFamily: fonts.display, fontSize: 52, lineHeight: 54, letterSpacing: -1 },
  title: { fontFamily: fonts.display, fontSize: 36, lineHeight: 40, letterSpacing: -0.5 },
  heading: { fontFamily: fonts.display, fontSize: 26, lineHeight: 30, letterSpacing: -0.2 },
  subheading: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 22, letterSpacing: -0.2 },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 23 },
  bodyStrong: { fontFamily: fonts.medium, fontSize: 16, lineHeight: 23 },
  small: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  label: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 16, letterSpacing: 0.2 },
  overline: { fontFamily: fonts.semibold, fontSize: 11, lineHeight: 14, letterSpacing: 1.4, textTransform: 'uppercase' as const },
  number: { fontFamily: fonts.display, fontSize: 44, lineHeight: 46, letterSpacing: -1 },
} as const;

export type TypeVariant = keyof typeof type;

/** Espacements sur une grille de 4. */
export const space = { xxs: 4, xs: 8, sm: 12, md: 16, lg: 20, xl: 24, xxl: 32, xxxl: 48 } as const;

export const radius = { sm: 10, md: 14, lg: 20, xl: 28, pill: 999 } as const;

export const motion = {
  fast: 160,
  base: 240,
  slow: 420,
  spring: { damping: 18, stiffness: 220, mass: 0.9 },
} as const;
