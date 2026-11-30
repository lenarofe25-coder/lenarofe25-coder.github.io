import { feature } from 'topojson-client';
import { geoContains } from 'd3-geo';
import type { Feature, FeatureCollection, Geometry } from 'geojson';
import type { Topology, GeometryCollection } from 'topojson-specification';
import world from 'world-atlas/countries-110m.json';

export type CountryFeature = Feature<Geometry, { name: string }>;

const topology = world as unknown as Topology<{ countries: GeometryCollection<{ name: string }> }>;

/** Contours de tous les pays du monde (Natural Earth 1:110 M, via world-atlas). */
export const WORLD: FeatureCollection<Geometry, { name: string }> = feature(
  topology,
  topology.objects.countries,
) as FeatureCollection<Geometry, { name: string }>;

const byIso = new Map<string, CountryFeature>();
for (const f of WORLD.features) if (f.id != null) byIso.set(String(f.id), f as CountryFeature);

export function featureByIso(iso: string): CountryFeature | undefined {
  return byIso.get(iso);
}

/** Le point est-il dans le pays ? (contours simplifiés : quelques km d'imprécision près des côtes) */
export function isInCountry(iso: string, lat: number, lng: number): boolean {
  const f = byIso.get(iso);
  return !!f && geoContains(f, [lng, lat]);
}

/** Pays du monde (contour simplifié) qui contient ce point. */
export function countryAt(lat: number, lng: number): CountryFeature | undefined {
  return WORLD.features.find((f) => geoContains(f, [lng, lat])) as CountryFeature | undefined;
}
