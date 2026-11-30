import type { City, Country } from '../data/countries';
import { streetViewSourceOption } from '../movement/MovementController';
import { isInCountry } from './geography';

export interface Spot {
  pano: string;
  lat: number;
  lng: number;
  /** Cap de départ tiré au hasard, pour ne pas toujours regarder vers le nord. */
  heading: number;
}

export type Target = { kind: 'country'; country: Country } | { kind: 'city'; country: Country; city: City };

const SEARCH_RADIUS_M = 1000;
const ROUNDS = 10;
const PARALLEL = 3;
const CITY_RADIUS_M = 6000;

const rand = (min: number, max: number) => min + Math.random() * (max - min);

/** Point au hasard dans la bounding box, conservé seulement s'il tombe dans le pays (pas en mer). */
function randomPointInCountry(country: Country): google.maps.LatLngLiteral | null {
  const { west, south, east, north } = country.bbox;
  for (let i = 0; i < 400; i++) {
    const lat = rand(south, north);
    const lng = rand(west, east);
    if (isInCountry(country.iso, lat, lng)) return { lat, lng };
  }
  return null;
}

/** Point au hasard (uniforme en surface) dans un disque autour d'une ville. */
function randomPointNear(city: City, radiusM: number): google.maps.LatLngLiteral {
  const r = radiusM * Math.sqrt(Math.random());
  const heading = rand(0, 360);
  const p = google.maps.geometry.spherical.computeOffset({ lat: city.lat, lng: city.lng }, r, heading);
  return { lat: p.lat(), lng: p.lng() };
}

async function lookup(
  service: google.maps.StreetViewService,
  location: google.maps.LatLngLiteral,
): Promise<{ pano: string; lat: number; lng: number } | null> {
  try {
    const { data } = await service.getPanorama({
      location,
      radius: SEARCH_RADIUS_M,
      preference: google.maps.StreetViewPreference.NEAREST,
      ...streetViewSourceOption(),
    });
    const loc = data.location;
    if (!loc?.pano || !loc.latLng) return null;
    return { pano: loc.pano, lat: loc.latLng.lat(), lng: loc.latLng.lng() };
  } catch {
    return null; // ZERO_RESULTS : pas d'image à moins d'1 km, on retente ailleurs.
  }
}

/**
 * Trouve un panorama Street View au hasard dans un pays ou autour d'une ville.
 * Pays : tirage dans la bounding box + vérification avec getPanorama (rayon 1 km), on recommence si
 * rien n'est trouvé. Après plusieurs échecs (pays peu couvert), on tire près d'une grande ville.
 */
export async function findRandomSpot(target: Target, signal?: AbortSignal): Promise<Spot> {
  const service = new google.maps.StreetViewService();
  const { country } = target;

  for (let round = 0; round < ROUNDS; round++) {
    if (signal?.aborted) throw new DOMException('Annulé', 'AbortError');
    const points: google.maps.LatLngLiteral[] = [];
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
    const found = await Promise.all(points.map((p) => lookup(service, p)));
    for (const f of found) {
      if (!f) continue;
      // Le panorama trouvé peut être juste de l'autre côté de la frontière.
      if (target.kind === 'country' && !isInCountry(country.iso, f.lat, f.lng)) continue;
      return { ...f, heading: Math.round(rand(0, 360)) };
    }
  }
  throw new Error(`Aucune image Street View trouvée pour ${target.kind === 'city' ? target.city.name : country.name}.`);
}
