import { useEffect, useState } from 'react';
import { StreetViewWalker, type WalkerPosition } from '../components/StreetViewWalker';
import { streetViewSourceOption } from '../movement/MovementController';

/** Page d'essai des commandes : Champs-Élysées, sans jeu autour. Accessible via #essai. */
export function MovementTest({ onBack }: { onBack: () => void }) {
  const [pano, setPano] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [pos, setPos] = useState<WalkerPosition | null>(null);

  useEffect(() => {
    new google.maps.StreetViewService()
      .getPanorama({
        location: { lat: 48.8698, lng: 2.3075 },
        radius: 100,
        preference: google.maps.StreetViewPreference.NEAREST,
        ...streetViewSourceOption(),
      })
      .then(({ data }) => setPano(data.location?.pano ?? null))
      .catch(() => setError(true));
  }, []);

  if (error) return <div className="center-screen">Aucun panorama trouvé.</div>;
  if (!pano) return <div className="center-screen"><div className="spinner" /></div>;
  return (
    <StreetViewWalker pano={pano} initialHeading={300} onPositionChange={setPos}>
      <div className="hud-top">
        <button className="icon-btn" onClick={onBack} aria-label="Retour">←</button>
        <div className="hud-title" data-testid="position">
          <strong>Essai des commandes</strong>{' '}
          {pos && <span className="muted">{pos.lat.toFixed(5)}, {pos.lng.toFixed(5)} · cap {Math.round(pos.heading)}°</span>}
        </div>
      </div>
    </StreetViewWalker>
  );
}
