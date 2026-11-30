import { useEffect, useState, type ReactNode } from 'react';
import { loadGoogleMaps, MapsLoadError, onMapsAuthFailure } from '../maps/loadGoogleMaps';

type State = { status: 'loading' } | { status: 'ready' } | { status: 'error'; kind: MapsLoadError['kind'] };

/** N'affiche ses enfants qu'une fois l'API Maps chargée ; explique quoi faire sinon. */
export function MapsGate({ children, onBack }: { children: ReactNode; onBack: () => void }) {
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    let alive = true;
    const off = onMapsAuthFailure(() => alive && setState({ status: 'error', kind: 'auth' }));
    loadGoogleMaps().then(
      () => alive && setState((s) => (s.status === 'error' ? s : { status: 'ready' })),
      (e: unknown) => alive && setState({ status: 'error', kind: e instanceof MapsLoadError ? e.kind : 'network' }),
    );
    return () => {
      alive = false;
      off();
    };
  }, []);

  if (state.status === 'ready') return <>{children}</>;
  if (state.status === 'loading') {
    return (
      <div className="center-screen">
        <div>
          <div className="spinner" />
          <p className="muted">Chargement de Google Maps…</p>
        </div>
      </div>
    );
  }
  return (
    <div className="center-screen">
      <div className="card" role="alert">
        <h2>Street View indisponible</h2>
        {state.kind === 'missing-key' && (
          <p>
            Aucune clé API trouvée. Copie <code>.env.example</code> en <code>.env</code>, renseigne{' '}
            <code>VITE_GOOGLE_MAPS_API_KEY</code> puis relance <code>npm run dev</code>. Le README explique comment
            créer la clé.
          </p>
        )}
        {state.kind === 'auth' && (
          <p>
            Google a refusé la clé API. Vérifie que <strong>Maps JavaScript API</strong> est activée, que la
            facturation est configurée et que l’adresse de ce site figure dans les restrictions de la clé.
          </p>
        )}
        {state.kind === 'network' && <p>Impossible de joindre Google Maps. Vérifie ta connexion et réessaie.</p>}
        <button className="btn" onClick={onBack}>
          ← Retour
        </button>
      </div>
    </div>
  );
}
