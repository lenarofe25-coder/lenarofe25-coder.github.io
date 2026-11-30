import { useEffect, useRef, useState } from 'react';
import { countryById, type Country } from '../data/countries';
import { featureByIso } from '../game/geography';

/** Thème sombre de la carte (styles JSON : fonctionnent sans Map ID). */
const DARK_STYLE: google.maps.MapTypeStyle[] = [
  { elementType: 'geometry', stylers: [{ color: '#1d2633' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#8b98a9' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#121821' }] },
  { featureType: 'administrative', elementType: 'geometry.stroke', stylers: [{ color: '#4b5b70' }] },
  { featureType: 'administrative.country', elementType: 'geometry.stroke', stylers: [{ color: '#7d8da3' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#2c3949' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#3d4f66' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0e1a2a' }] },
];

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

/** Mini-carte Google repliable, en bas à droite. */
export function MiniMap({ mode, open, onOpenChange, large, hint }: Props) {
  const div = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const markerRef = useRef<google.maps.Marker | null>(null);
  const modeRef = useRef(mode);
  modeRef.current = mode;
  // La carte n'est créée qu'à la première ouverture (chaque chargement de carte est facturé).
  const [created, setCreated] = useState(false);
  useEffect(() => {
    if (open) setCreated(true);
  }, [open]);

  useEffect(() => {
    if (!created || !div.current || mapRef.current) return;
    const map = new google.maps.Map(div.current, {
      center: { lat: 30, lng: 10 },
      zoom: 2,
      disableDefaultUI: true,
      zoomControl: true,
      gestureHandling: 'greedy',
      clickableIcons: false,
      keyboardShortcuts: false,
      styles: DARK_STYLE,
      backgroundColor: '#0e1a2a',
    });
    mapRef.current = map;
    markerRef.current = new google.maps.Marker({ map: null, clickable: false });
    // Clic sur un pays du quiz (couche de données) ou ailleurs.
    map.data.addListener('click', (e: google.maps.Data.MouseEvent) => {
      const m = modeRef.current;
      if (m.kind === 'guess') m.onSelect(String(e.feature.getProperty('countryId')));
    });
    map.addListener('click', () => {
      const m = modeRef.current;
      if (m.kind === 'guess') m.onSelect(null);
    });
  }, [created]);

  // Pays affichés sur la couche de données (quiz).
  const countriesKey = mode.kind === 'guess' ? mode.countries.map((c) => c.id).join(',') : mode.kind === 'reveal' ? mode.answer.id : '';
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.data.forEach((f) => map.data.remove(f));
    const list = mode.kind === 'guess' ? mode.countries : [];
    if (mode.kind === 'reveal') {
      list.push(mode.answer);
      if (mode.guessId && mode.guessId !== mode.answer.id) {
        const guessed = countryById(mode.guessId);
        const g = guessed && featureByIso(guessed.iso);
        if (g) map.data.addGeoJson({ ...g, properties: { countryId: mode.guessId } });
      }
    }
    for (const c of list) {
      const f = featureByIso(c.iso);
      if (f) map.data.addGeoJson({ ...f, properties: { countryId: c.id } });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [created, countriesKey, mode.kind]);

  // Style des pays selon la sélection / la correction.
  const selected = mode.kind === 'guess' ? mode.selectedId : mode.kind === 'reveal' ? mode.guessId : null;
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.data.setStyle((f) => {
      const id = String(f.getProperty('countryId'));
      let color = '#58a6ff';
      let opacity = id === selected ? 0.55 : 0.18;
      if (mode.kind === 'reveal') {
        color = id === mode.answer.id ? '#3fb950' : '#f85149';
        opacity = 0.4;
      }
      return {
        fillColor: color,
        fillOpacity: opacity,
        strokeColor: color,
        strokeWeight: id === selected ? 2 : 1,
        cursor: mode.kind === 'guess' ? 'pointer' : 'default',
        clickable: mode.kind === 'guess',
      };
    });
  }, [created, selected, mode]);

  // Position du joueur (balade) ou du lieu à trouver (correction).
  const follow = mode.kind === 'follow' ? mode.position : null;
  const reveal = mode.kind === 'reveal' ? mode.spot : null;
  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !marker) return;
    if (follow) {
      marker.setOptions({
        map,
        position: follow,
        icon: {
          path: google.maps.SymbolPath.FORWARD_CLOSED_ARROW,
          scale: 5,
          rotation: follow.heading,
          fillColor: '#f78166',
          fillOpacity: 1,
          strokeColor: '#ffffff',
          strokeWeight: 1.5,
        },
      });
      if (map.getZoom()! < 12) map.setZoom(16);
      map.panTo(follow);
    } else if (reveal) {
      marker.setOptions({
        map,
        position: reveal,
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          scale: 7,
          fillColor: '#f78166',
          fillOpacity: 1,
          strokeColor: '#ffffff',
          strokeWeight: 2,
        },
      });
      map.setZoom(4);
      map.panTo(reveal);
    } else {
      marker.setMap(null);
      map.setZoom(2);
      map.setCenter({ lat: 30, lng: 10 });
    }
  }, [created, follow?.lat, follow?.lng, follow?.heading, reveal?.lat, reveal?.lng, mode.kind]);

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

