import { useEffect, useState } from 'react';

export type Route =
  | { name: 'home' }
  | { name: 'free-setup'; countryId?: string }
  | { name: 'free'; countryId: string; city?: string }
  | { name: 'quiz' }
  | { name: 'countries' }
  | { name: 'country'; countryId: string }
  | { name: 'progress' }
  | { name: 'essai' };

/** Routes dans le hash : le bouton retour du téléphone marche et l'appli tient sur GitHub Pages. */
export function parseHash(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent).filter(Boolean);
  switch (parts[0]) {
    case 'balade':
      return parts[1] ? { name: 'free-setup', countryId: parts[1] } : { name: 'free-setup' };
    case 'go':
      return parts[1] ? { name: 'free', countryId: parts[1], city: parts[2] } : { name: 'free-setup' };
    case 'quiz':
      return { name: 'quiz' };
    case 'fiches':
      return parts[1] ? { name: 'country', countryId: parts[1] } : { name: 'countries' };
    case 'progression':
      return { name: 'progress' };
    case 'essai':
      return { name: 'essai' };
    default:
      return { name: 'home' };
  }
}

export function hrefFor(r: Route): string {
  const enc = encodeURIComponent;
  switch (r.name) {
    case 'home':
      return '#';
    case 'free-setup':
      return r.countryId ? `#balade/${enc(r.countryId)}` : '#balade';
    case 'free':
      return r.city ? `#go/${enc(r.countryId)}/${enc(r.city)}` : `#go/${enc(r.countryId)}`;
    case 'quiz':
      return '#quiz';
    case 'countries':
      return '#fiches';
    case 'country':
      return `#fiches/${enc(r.countryId)}`;
    case 'progress':
      return '#progression';
    case 'essai':
      return '#essai';
  }
}

export function useRoute(): [Route, (r: Route, replace?: boolean) => void] {
  const [route, setRoute] = useState<Route>(() => parseHash(location.hash));
  useEffect(() => {
    const on = () => setRoute(parseHash(location.hash));
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const go = (r: Route, replace = false) => {
    const href = hrefFor(r);
    const url = href === '#' ? location.pathname + location.search : href;
    // L'état { repere: true } marque les pages ouvertes depuis l'appli (voir canGoBack).
    if (replace) history.replaceState(history.state, '', url);
    else history.pushState({ repere: true }, '', url);
    setRoute(r);
  };
  return [route, go];
}

/** Vrai si la page actuelle a été ouverte depuis l'appli : history.back() y ramène. */
export function canGoBack(): boolean {
  return !!(history.state as { repere?: boolean } | null)?.repere;
}
