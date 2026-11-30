import raw from './countries.json';

export type ClueCategory =
  | 'conduite'
  | 'plaques'
  | 'bornes'
  | 'marquage'
  | 'poteaux'
  | 'panneaux'
  | 'langue'
  | 'vegetation'
  | 'voiture'
  | 'domaine';

export interface Clue {
  category: ClueCategory;
  title: string;
  description: string;
}

export interface City {
  name: string;
  lat: number;
  lng: number;
}

export interface Country {
  id: string;
  /** Code ISO 3166 numérique, identifiant des pays dans world-atlas. */
  iso: string;
  name: string;
  flag: string;
  bbox: { west: number; south: number; east: number; north: number };
  cities: City[];
  clues: Clue[];
}

export const COUNTRIES = raw as Country[];

export const CATEGORY_LABELS: Record<ClueCategory, { label: string; icon: string }> = {
  conduite: { label: 'Côté de conduite', icon: '🚗' },
  plaques: { label: 'Plaques', icon: '🔢' },
  bornes: { label: 'Bornes kilométriques', icon: '📍' },
  marquage: { label: 'Marquage au sol', icon: '〰️' },
  poteaux: { label: 'Poteaux électriques', icon: '⚡' },
  panneaux: { label: 'Panneaux', icon: '🪧' },
  langue: { label: 'Alphabet et langue', icon: '🔤' },
  vegetation: { label: 'Végétation', icon: '🌳' },
  voiture: { label: 'Voiture Google', icon: '📷' },
  domaine: { label: 'Domaine internet', icon: '🌐' },
};

/** Ce qu'il faut regarder, sans donner la réponse (panneau d'indices du quiz). */
export const WHAT_TO_LOOK_AT: Record<ClueCategory, string> = {
  conduite: 'De quel côté roulent les voitures ? Où est le volant des voitures garées ?',
  plaques: 'Couleur, forme et bandes des plaques d’immatriculation.',
  bornes: 'Bornes ou panneaux de kilométrage au bord de la route.',
  marquage: 'Couleur de la ligne centrale et des lignes de rive.',
  poteaux: 'Matière et forme des poteaux, densité des câbles.',
  panneaux: 'Couleur des panneaux de direction, forme des panneaux de danger, unité de vitesse.',
  langue: 'Alphabet, accents, mots sur les enseignes.',
  vegetation: 'Climat, arbres, couleur de la terre, relief.',
  voiture: 'Densité et âge des images, petites routes couvertes ou non.',
  domaine: 'Adresses web et numéros de téléphone sur les enseignes et camionnettes.',
};

export function countryById(id: string): Country | undefined {
  return COUNTRIES.find((c) => c.id === id);
}
