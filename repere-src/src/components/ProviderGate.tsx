import type { ReactNode } from 'react';
import { getProvider } from '../streetview/provider';

/** N'affiche les écrans de balade que si le jeton Mapillary est configuré ; explique quoi faire sinon. */
export function ProviderGate({ children, onBack }: { children: ReactNode; onBack: () => void }) {
  if (getProvider().isConfigured()) return <>{children}</>;
  return (
    <div className="center-screen">
      <div className="card" role="alert">
        <h2>Jeton Mapillary manquant</h2>
        <p>
          Les images viennent de Mapillary (gratuit, sans carte bancaire). Crée un jeton client sur{' '}
          <a href="https://www.mapillary.com/dashboard/developers" target="_blank" rel="noreferrer">
            mapillary.com/dashboard/developers
          </a>
          , copie <code>.env.example</code> en <code>.env</code>, renseigne <code>VITE_MAPILLARY_TOKEN</code> puis relance{' '}
          <code>npm run dev</code>. Le README détaille chaque étape.
        </p>
        <button className="btn" onClick={onBack}>
          ← Retour
        </button>
      </div>
    </div>
  );
}
