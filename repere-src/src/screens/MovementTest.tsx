import { useEffect, useState } from 'react';
import { StreetWalker, type WalkerPosition } from '../components/StreetWalker';
import { Loading } from '../components/Loading';
import { findNearestImage } from '../game/randomLocation';
import { ProviderAuthError } from '../streetview/types';

/** Page d'essai des commandes : Champs-Élysées, sans jeu autour. Accessible via #essai. */
export function MovementTest({ onBack }: { onBack: () => void }) {
  const [imageId, setImageId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pos, setPos] = useState<WalkerPosition | null>(null);

  useEffect(() => {
    findNearestImage({ lat: 48.8698, lng: 2.3075 }, 300).then(
      (hit) => (hit ? setImageId(hit.id) : setError('Aucune image à 360° trouvée sur les Champs-Élysées.')),
      (e) => setError(e instanceof ProviderAuthError ? 'Jeton Mapillary refusé.' : 'Mapillary injoignable.'),
    );
  }, []);

  if (error) {
    return (
      <div className="center-screen">
        <div className="card" role="alert">
          <p>{error}</p>
          <button className="btn" onClick={onBack}>← Retour</button>
        </div>
      </div>
    );
  }
  if (!imageId) return <Loading text="Recherche d’une image…" />;
  return (
    <StreetWalker imageId={imageId} initialHeading={300} onPositionChange={setPos}>
      <div className="hud-top">
        <button className="icon-btn" onClick={onBack} aria-label="Retour">←</button>
        <div className="hud-title" data-testid="position">
          <strong>Essai des commandes</strong>{' '}
          {pos && <span className="muted">{pos.lat.toFixed(5)}, {pos.lng.toFixed(5)} · cap {Math.round(pos.heading)}°</span>}
        </div>
      </div>
    </StreetWalker>
  );
}
