// Chargement unique de l'API Maps JavaScript (Street View + géométrie sphérique).
// Les images ne passent que par l'API : rien n'est téléchargé ni stocké par l'appli.

export const API_KEY: string = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '').trim();

export class MapsLoadError extends Error {
  constructor(
    message: string,
    readonly kind: 'missing-key' | 'auth' | 'network',
  ) {
    super(message);
  }
}

let promise: Promise<typeof google.maps> | null = null;

declare global {
  interface Window {
    __repereMapsReady?: () => void;
    gm_authFailure?: () => void;
  }
}

/** Erreurs d'authentification signalées par Google après coup (clé refusée, API non activée…). */
const authListeners = new Set<() => void>();
export function onMapsAuthFailure(cb: () => void): () => void {
  authListeners.add(cb);
  return () => authListeners.delete(cb);
}

export function loadGoogleMaps(): Promise<typeof google.maps> {
  if (promise) return promise;
  promise = new Promise((resolve, reject) => {
    // Déjà présente (tests avec une fausse API, ou script inclus à la main).
    if (window.google?.maps?.StreetViewPanorama) {
      resolve(window.google.maps);
      return;
    }
    if (!API_KEY) {
      reject(new MapsLoadError('Clé API absente', 'missing-key'));
      return;
    }
    window.gm_authFailure = () => authListeners.forEach((cb) => cb());
    window.__repereMapsReady = () => resolve(window.google.maps);
    const params = new URLSearchParams({
      key: API_KEY,
      v: 'weekly',
      libraries: 'geometry',
      language: 'fr',
      region: 'FR',
      callback: '__repereMapsReady',
      loading: 'async',
    });
    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?${params}`;
    script.async = true;
    script.onerror = () => {
      promise = null;
      reject(new MapsLoadError('Impossible de joindre Google Maps', 'network'));
    };
    document.head.appendChild(script);
  });
  return promise;
}
