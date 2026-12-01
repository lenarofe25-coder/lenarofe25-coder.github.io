import { useEffect, useState } from 'react';
import { ProviderAuthError } from '../streetview/types';
import { findRandomSpot, type Spot, type Target } from './randomLocation';

export type SpotState =
  | { status: 'loading' }
  /** `searching` : un nouveau lieu est en cours de recherche, l'ancien reste affiché. */
  | { status: 'ready'; spot: Spot; searching: boolean }
  /** `auth` : jeton refusé, inutile de réessayer ailleurs. */
  | { status: 'error'; message: string; auth: boolean };

/** Cherche un lieu au hasard ; relance la recherche quand la cible ou `nonce` change. */
export function useSpot(target: Target | null, nonce: number): SpotState {
  const [state, setState] = useState<SpotState>({ status: 'loading' });
  const key = target ? `${target.country.id}/${target.kind === 'city' ? target.city.name : ''}` : '';
  useEffect(() => {
    if (!target) return;
    const ctrl = new AbortController();
    setState((s) => (s.status === 'ready' ? { ...s, searching: true } : { status: 'loading' }));
    findRandomSpot(target, ctrl.signal).then(
      (spot) => !ctrl.signal.aborted && setState({ status: 'ready', spot, searching: false }),
      (e: Error) =>
        !ctrl.signal.aborted &&
        setState(
          e instanceof ProviderAuthError
            ? { status: 'error', auth: true, message: 'Mapillary a refusé le jeton : vérifie VITE_MAPILLARY_TOKEN (voir le README).' }
            : { status: 'error', auth: false, message: e.message },
        ),
    );
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, nonce]);
  return state;
}
