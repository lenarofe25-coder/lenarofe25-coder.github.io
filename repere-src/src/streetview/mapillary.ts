import type { NavigationEdgeStatus, Viewer } from 'mapillary-js';
import { clamp, normalizeHeading, type LatLng } from '../movement/geo';
import {
  ProviderAuthError,
  type CreateViewOptions,
  type ImageHit,
  type Pov,
  type StreetLink,
  type StreetProvider,
  type StreetView,
} from './types';

// Mapillary : images de rue collaboratives (Meta), API gratuite avec un simple jeton client.
// Les images ne passent que par la visionneuse officielle MapillaryJS et l'API Graph :
// rien n'est téléchargé ni stocké par l'appli.

export const MAPILLARY_TOKEN: string = (import.meta.env.VITE_MAPILLARY_TOKEN ?? '').trim();
const GRAPH_URL = 'https://graph.mapillary.com';

// Valeurs de NavigationDirection (mapillary-js) qui correspondent à un vrai déplacement.
// Les autres (TurnLeft/Right/U, Similar) tournent sur place ou restent au même endroit.
const NAV = { StepLeft: 2, StepRight: 3, StepForward: 4, StepBackward: 5, Spherical: 9 } as const;
const MOVING_DIRECTIONS = new Set<number>(Object.values(NAV));

/**
 * worldMotionAzimuth : angle en radians, sens antihoraire depuis l'axe X (est) du repère local.
 * Cap boussole = 90° − azimut (même formule que azimuthalToBearing dans mapillary-js).
 */
export function azimuthToHeading(azimuth: number): number {
  return normalizeHeading(90 - (azimuth * 180) / Math.PI);
}

/** Liens de déplacement à partir des arêtes spatiales calculées par MapillaryJS. */
export function linksFromEdges(status: NavigationEdgeStatus | null | undefined): StreetLink[] {
  if (!status?.cached) return [];
  const seen = new Set<string>();
  const links: StreetLink[] = [];
  for (const edge of status.edges) {
    const az = edge.data.worldMotionAzimuth;
    if (!MOVING_DIRECTIONS.has(edge.data.direction) || !Number.isFinite(az) || seen.has(edge.target)) continue;
    seen.add(edge.target);
    links.push({ id: edge.target, heading: azimuthToHeading(az) });
  }
  return links;
}

/**
 * Coordonnée « basic » horizontale (0 à 1, tour complet sur une image à 360°) pour un cap donné.
 * `offset` = cap regardé quand x = 0, mesuré sur l'image affichée.
 */
export function headingToBasicX(heading: number, offset: number): number {
  const x = normalizeHeading(heading - offset) / 360;
  return x >= 1 ? 0 : x;
}

export function pitchToBasicY(pitch: number): number {
  return clamp(0.5 - pitch / 180, 0.05, 0.95);
}

// ---------- API Graph ----------

interface GraphImage {
  id: string;
  geometry?: { coordinates: [number, number] };
  computed_geometry?: { coordinates: [number, number] };
}

async function searchImages(bbox: [number, number, number, number], limit = 20): Promise<ImageHit[]> {
  const params = new URLSearchParams({
    fields: 'id,computed_geometry,geometry',
    bbox: bbox.map((n) => n.toFixed(6)).join(','),
    is_pano: 'true',
    limit: String(limit),
  });
  // Même en-tête que MapillaryJS : « Authorization: OAuth <jeton> ».
  const res = await fetch(`${GRAPH_URL}/images?${params}`, { headers: { Authorization: `OAuth ${MAPILLARY_TOKEN}` } });
  if (res.status === 401 || res.status === 403) throw new ProviderAuthError('Jeton Mapillary refusé');
  if (!res.ok) throw new Error(`Mapillary a répondu ${res.status}`);
  const json = (await res.json()) as { data?: GraphImage[] };
  const hits: ImageHit[] = [];
  for (const img of json.data ?? []) {
    const c = img.computed_geometry?.coordinates ?? img.geometry?.coordinates;
    if (img.id && c) hits.push({ id: String(img.id), lng: c[0], lat: c[1] });
  }
  return hits;
}

/** Erreur « jeton invalide » de l'API Graph (code OAuth 190) remontée par MapillaryJS. */
function isAuthError(e: unknown): boolean {
  return /\b190\b|OAuth|access token/i.test(String((e as Error)?.message ?? e));
}

// ---------- Visionneuse ----------

class MapillaryView implements StreetView {
  private imageId: string | null = null;
  private position: LatLng | null = null;
  private links: StreetLink[] = [];
  private pov: Pov;
  /** Cap regardé en x = 0 sur l'image actuelle (null tant qu'il n'est pas mesuré). */
  private offset: number | null = null;
  private calibration: Promise<void> = Promise.resolve();
  private readonly povListeners = new Set<(p: Pov) => void>();
  private readonly imageListeners = new Set<(id: string) => void>();

  constructor(
    private readonly viewer: Viewer,
    heading: number,
  ) {
    this.pov = { heading, pitch: 0 };
    viewer.on('image', (e) => {
      const img = e.image;
      if (!img) return;
      this.imageId = img.id;
      const ll = img.computedLngLat ?? img.lngLat;
      this.position = { lat: ll.lat, lng: ll.lng };
      this.links = linksFromEdges(img.spatialEdges);
      this.offset = null;
      // On mesure l'orientation de la nouvelle image, puis on remet le regard voulu.
      this.calibration = this.calibrate().then(() => this.applyPov());
      this.imageListeners.forEach((cb) => cb(img.id));
    });
    viewer.on('spatialedges', (e) => {
      this.links = linksFromEdges(e.status);
    });
    viewer.on('pov', () => {
      if (this.offset == null) return;
      void viewer.getPointOfView().then((p) => {
        this.pov = { heading: p.bearing, pitch: p.tilt };
        this.povListeners.forEach((cb) => cb(this.pov));
      });
    });
  }

  private async calibrate(): Promise<void> {
    const [center, bearing] = await Promise.all([this.viewer.getCenter(), this.viewer.getBearing()]);
    this.offset = normalizeHeading(bearing - center[0] * 360);
  }

  private applyPov(): void {
    if (this.offset == null) return;
    this.viewer.setCenter([headingToBasicX(this.pov.heading, this.offset), pitchToBasicY(this.pov.pitch)]);
  }

  getImageId() {
    return this.imageId;
  }
  getPosition() {
    return this.position;
  }
  getLinks() {
    return this.links;
  }
  getPov() {
    return { ...this.pov };
  }
  setPov(pov: Pov) {
    this.pov = { heading: normalizeHeading(pov.heading), pitch: clamp(pov.pitch, -80, 80) };
    this.applyPov();
  }
  async moveTo(id: string): Promise<boolean> {
    try {
      await this.viewer.moveTo(id);
      await this.calibration;
      return this.imageId === id;
    } catch {
      return false;
    }
  }
  onPovChange(cb: (p: Pov) => void) {
    this.povListeners.add(cb);
    return () => this.povListeners.delete(cb);
  }
  onImageChange(cb: (id: string) => void) {
    this.imageListeners.add(cb);
    return () => this.imageListeners.delete(cb);
  }
  destroy() {
    this.povListeners.clear();
    this.imageListeners.clear();
    this.viewer.remove();
  }
}

async function createView(container: HTMLElement, { imageId, heading }: CreateViewOptions): Promise<StreetView> {
  // MapillaryJS est lourd (WebGL) : chargé seulement au premier panorama.
  const [{ Viewer, CameraControls, TransitionMode }] = await Promise.all([
    import('mapillary-js'),
    import('mapillary-js/dist/mapillary.css'),
  ]);
  const viewer = new Viewer({
    accessToken: MAPILLARY_TOKEN,
    container,
    imageId,
    cameraControls: CameraControls.Street,
    // Pas d'animation de Mapillary entre deux images : notre fondu suffit et la cadence reste maîtrisée.
    transitionMode: TransitionMode.Instantaneous,
    trackResize: true,
    component: {
      // Aucune commande native : ni flèches, ni clavier, ni lecture de séquence, ni zoom.
      direction: false,
      keyboard: false,
      sequence: false,
      zoom: false,
      bearing: false,
      cover: false,
      marker: false,
      popup: false,
      slider: false,
      spatial: false,
      tag: false,
      // On garde le glisser pour regarder autour, et la mention de l'auteur des photos.
      pointer: { dragPan: true, scrollZoom: false, touchZoom: false, earthControl: false },
      attribution: true,
      image: true,
      cache: true,
    },
  });
  try {
    // Seulement les images à 360° : la caméra peut alors tourner librement.
    await viewer.setFilter(['==', 'cameraType', 'spherical']);
  } catch (e) {
    viewer.remove();
    throw isAuthError(e) ? new ProviderAuthError('Jeton Mapillary refusé') : e;
  }
  return new MapillaryView(viewer, heading);
}

export const mapillaryProvider: StreetProvider = {
  name: 'Mapillary',
  isConfigured: () => MAPILLARY_TOKEN.length > 0,
  createView,
  searchImages,
};
