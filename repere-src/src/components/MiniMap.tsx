import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Feature, Geometry } from 'geojson';
import { countryById, type Country } from '../data/countries';
import { featureByIso } from '../game/geography';

export type MiniMapMode =
  | { kind: 'follow'; position: { lat: number; lng: number; heading: number } | null }
  | { kind: 'guess'; countries: Country[]; selectedId: string | null; onSelect: (id: string | null) => void }
  | { kind: 'reveal'; answer: Country; spot: { lat: number; lng: number }; guessId: string | null };

interface Props {
  mode: MiniMapMode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Ouvre la carte en grand (choix d'un pays sur la carte). */
  large?: boolean;
  hint?: string;
}

// Fond de carte sombre gratuit (données OpenStreetMap, rendu CARTO), sans clé.
const TILES = 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png';
const ATTRIBUTION =
  '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> © <a href="https://carto.com/attributions">CARTO</a>';

type CountryProps = { countryId: string };

/** Mini-carte repliable, en bas à droite. */
export function MiniMap({ mode, open, onOpenChange, large, hint }: Props) {
  const div = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.GeoJSON<CountryProps> | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const modeRef = useRef(mode);
  modeRef.current = mode;

  // Création unique de la carte.
  useEffect(() => {
    if (!div.current) return;
    const map = L.map(div.current, { zoomControl: true, worldCopyJump: true, minZoom: 1 }).setView([30, 10], 2);
    L.tileLayer(TILES, { subdomains: 'abcd', maxZoom: 19, attribution: ATTRIBUTION }).addTo(map);
    map.attributionControl.setPrefix(false);
    map.on('click', () => {
      const m = modeRef.current;
      if (m.kind === 'guess') m.onSelect(null);
    });
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
      markerRef.current = null;
    };
  }, []);

  // Leaflet doit recalculer sa taille quand le panneau s'affiche ou s'agrandit.
  useEffect(() => {
    if (open) requestAnimationFrame(() => mapRef.current?.invalidateSize());
  }, [open, large]);

  // Pays dessinés : les 10 pays du quiz (choix), ou la réponse et la réponse donnée (correction).
  const selected = mode.kind === 'guess' ? mode.selectedId : mode.kind === 'reveal' ? mode.guessId : null;
  const shownIds =
    mode.kind === 'guess'
      ? mode.countries.map((c) => c.id)
      : mode.kind === 'reveal'
        ? [mode.answer.id, ...(mode.guessId && mode.guessId !== mode.answer.id ? [mode.guessId] : [])]
        : [];
  const shownKey = `${mode.kind}:${shownIds.join(',')}:${selected ?? ''}`;
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    layerRef.current?.remove();
    layerRef.current = null;
    if (!shownIds.length) return;
    const features: Feature<Geometry, CountryProps>[] = [];
    for (const id of shownIds) {
      const f = featureByIso(countryById(id)?.iso ?? '');
      if (f) features.push({ ...f, properties: { countryId: id } });
    }
    const m = modeRef.current;
    const layer = L.geoJSON<CountryProps>(
      { type: 'FeatureCollection', features } as GeoJSON.FeatureCollection<Geometry, CountryProps>,
      {
        style: (f) => {
          const id = f?.properties.countryId ?? '';
          let color = '#58a6ff';
          let fillOpacity = id === selected ? 0.55 : 0.18;
          if (m.kind === 'reveal') {
            color = m.answer.id === id ? '#3fb950' : '#f85149';
            fillOpacity = 0.4;
          }
          return {
            color,
            weight: id === selected ? 2.5 : 1,
            fillColor: color,
            fillOpacity,
            className: `country country-${id}`,
            interactive: m.kind === 'guess',
          };
        },
        onEachFeature: (f, l) => {
          l.on('click', (e) => {
            L.DomEvent.stopPropagation(e);
            const cur = modeRef.current;
            if (cur.kind === 'guess') cur.onSelect(f.properties.countryId);
          });
        },
      },
    ).addTo(map);
    layerRef.current = layer;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shownKey]);

  // Position du joueur (balade) ou du lieu à trouver (correction).
  const follow = mode.kind === 'follow' ? mode.position : null;
  const reveal = mode.kind === 'reveal' ? mode.spot : null;
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const at = follow ?? reveal;
    if (!at) {
      markerRef.current?.remove();
      markerRef.current = null;
      if (mode.kind === 'guess') map.setView([30, 10], 2);
      return;
    }
    const html = follow
      ? `<div class="map-arrow" style="transform: rotate(${follow.heading}deg)"></div>`
      : '<div class="map-dot"></div>';
    const icon = L.divIcon({ html, className: 'map-icon', iconSize: [24, 24], iconAnchor: [12, 12] });
    if (!markerRef.current) markerRef.current = L.marker([at.lat, at.lng], { icon, interactive: false }).addTo(map);
    else markerRef.current.setLatLng([at.lat, at.lng]).setIcon(icon);
    if (follow) {
      if (map.getZoom() < 12) map.setView([at.lat, at.lng], 16);
      else map.panTo([at.lat, at.lng], { animate: true });
    } else {
      map.setView([at.lat, at.lng], 4);
    }
  }, [follow?.lat, follow?.lng, follow?.heading, reveal?.lat, reveal?.lng, mode.kind]);

  return (
    <div className={`minimap${large ? ' is-large' : ''}`}>
      <div className="minimap-panel" hidden={!open} data-testid="minimap">
        <div ref={div} className="minimap-map" />
        {hint && <div className="minimap-hint">{hint}</div>}
        <div className="minimap-toolbar">
          <button className="icon-btn" onClick={() => onOpenChange(false)} aria-label="Replier la carte">
            ✕
          </button>
        </div>
      </div>
      {!open && (
        <button className="icon-btn minimap-toggle" onClick={() => onOpenChange(true)} aria-label="Afficher la carte">
          🗺️
        </button>
      )}
    </div>
  );
}
