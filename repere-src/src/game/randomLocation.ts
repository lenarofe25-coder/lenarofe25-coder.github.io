import type { City, Country } from '../data/countries';
import { bboxAround, computeDistance, computeOffset, type LatLng } from '../movement/geo';
import { getProvider } from '../streetview/provider';
import { ProviderAuthError, type ImageHit } from '../streetview/types';
import { isInCountry } from './geography';

export interface Spot extends LatLng {
  imageId: string;
  /** Cap de départ tiré au hasard, pour ne pas toujours regarder vers le nord. */
  heading: number;
}

export type Target = { kind: 'country'; country: Country } | { kind: 'city'; country: Country; city: City };

/** On cherche des images à moins d'1 km du point tiré (boîte de 2 km de côté). */
const SEARCH_HALF_SIZE_M = 1000;
const ROUNDS = 12;
const PARALLEL = 3;
const CITY_RADIUS_M = 6000;

const rand = (min: number, max: number) => min + Math.random() * (max - min);

/** Point au hasard dans la bounding box, conservé seulement s'il tombe dans le pays (pas en mer). */
function randomPointInCountry(country: Country): LatLng | null {
  const { west, south, east, north } = country.bbox;
  for (let i = 0; i < 400; i++) {
    const lat = rand(south, north);
    const lng = rand(west, east);
    if (isInCountry(country.iso, lat, lng)) return { lat, lng };
  }
  return null;
}

/** Point au hasard (uniforme en surface) dans un disque autour d'une ville. */
function randomPointNear(city: City, radiusM: number): LatLng {
  return computeOffset({ lat: city.lat, lng: city.lng }, radiusM * Math.sqrt(Math.random()), rand(0, 360));
}

/** L'image la plus proche du point, à moins de `radius` mètres ; null s'il n'y en a pas. */
export async function findNearestImage(point: LatLng, radius = SEARCH_HALF_SIZE_M): Promise<ImageHit | null> {
  try {
    const hits = await getProvider().searchImages(bboxAround(point, radius), 50);
    let best: ImageHit | null = null;
    let bestD = radius;
    for (const h of hits) {
      const d = computeDistance(point, h);
      if (d <= bestD) {
        best = h;
        bestD = d;
      }
    }
    return best;
  } catch (e) {
    if (e instanceof ProviderAuthError) throw e; // inutile de réessayer avec un jeton refusé
    return null;
  }
}

/**
 * Trouve une image à 360° au hasard dans un pays ou autour d'une ville.
 * Pays : tirage dans la bounding box (gardé s'il tombe dans le contour du pays), puis recherche
 * d'images à moins d'1 km ; on recommence si rien n'est trouvé. Après plusieurs échecs
 * (campagne peu couverte), on tire près d'une grande ville.
 */
export async function findRandomSpot(target: Target, signal?: AbortSignal): Promise<Spot> {
  const { country } = target;
  for (let round = 0; round < ROUNDS; round++) {
    if (signal?.aborted) throw new DOMException('Annulé', 'AbortError');
    const points: LatLng[] = [];
    for (let i = 0; i < PARALLEL; i++) {
      if (target.kind === 'city') {
        points.push(randomPointNear(target.city, CITY_RADIUS_M));
      } else if (round < ROUNDS / 2) {
        const p = randomPointInCountry(country);
        if (p) points.push(p);
      } else {
        const city = country.cities[Math.floor(Math.random() * country.cities.length)];
        points.push(randomPointNear(city, 40000));
      }
    }
    const found = await Promise.all(points.map((p) => findNearestImage(p)));
    for (const f of found) {
      if (!f) continue;
      // L'image trouvée peut être juste de l'autre côté de la frontière.
      if (target.kind === 'country' && !isInCountry(country.iso, f.lat, f.lng)) continue;
      return { imageId: f.id, lat: f.lat, lng: f.lng, heading: Math.round(rand(0, 360)) };
    }
  }
  throw new Error(
    `Aucune image à 360° trouvée ${target.kind === 'city' ? `autour de ${target.city.name}` : `en ${country.name}`}. Réessaie.`,
  );
}
