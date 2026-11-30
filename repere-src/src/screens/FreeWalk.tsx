import { useMemo, useState } from 'react';
import { CluesPanel } from '../components/CluesPanel';
import { Loading } from '../components/Loading';
import { MiniMap } from '../components/MiniMap';
import { StreetViewWalker, type WalkerPosition } from '../components/StreetViewWalker';
import { countryById } from '../data/countries';
import type { Target } from '../game/randomLocation';
import { useSpot } from '../game/useSpot';

const wide = () => window.matchMedia('(min-width: 900px)').matches;
/** Sur téléphone, indices et carte ne tiennent pas ensemble : ouvrir l'un replie l'autre. */
const narrow = () => window.matchMedia('(max-width: 699px)').matches;

export function FreeWalk({ countryId, cityName, back }: { countryId: string; cityName?: string; back: () => void }) {
  const country = countryById(countryId);
  const city = country?.cities.find((c) => c.name === cityName);
  const target = useMemo<Target | null>(
    () => (country ? (city ? { kind: 'city', country, city } : { kind: 'country', country }) : null),
    [country, city],
  );
  const [nonce, setNonce] = useState(0);
  const spot = useSpot(target, nonce);
  const [position, setPosition] = useState<WalkerPosition | null>(null);
  const [cluesOpen, setCluesOpen] = useState(wide);
  const [mapOpen, setMapOpen] = useState(wide);

  if (!country) {
    return (
      <div className="center-screen">
        <div className="card">
          <p>Pays inconnu.</p>
          <button className="btn" onClick={back}>← Retour</button>
        </div>
      </div>
    );
  }
  if (spot.status === 'loading') return <Loading text={`Recherche d’un lieu ${city ? `autour de ${city.name}` : `en ${country.name}`}…`} />;
  if (spot.status === 'error') {
    return (
      <div className="center-screen">
        <div className="card" role="alert">
          <p>{spot.message}</p>
          <div className="row">
            <button className="btn" onClick={back}>← Retour</button>
            <button className="btn btn-primary" onClick={() => setNonce((n) => n + 1)}>Réessayer</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <StreetViewWalker pano={spot.spot.pano} initialHeading={spot.spot.heading} onPositionChange={setPosition}>
      <div className="hud-top">
        <button className="icon-btn" onClick={back} aria-label="Retour">←</button>
        <div className="hud-title">
          <strong>{country.flag} {country.name}</strong>
          {city && <span className="muted"> · {city.name}</span>}
        </div>
        <button className="icon-btn" onClick={() => setNonce((n) => n + 1)} aria-label="Nouveau lieu au hasard" title="Nouveau lieu">
          🎲
        </button>
      </div>
      {spot.searching && <div className="toast" role="status">Recherche d’un nouveau lieu…</div>}
      <CluesPanel
        title={`Indices : ${country.name}`}
        clues={country.clues}
        open={cluesOpen}
        onOpenChange={(o) => {
          setCluesOpen(o);
          if (o && narrow()) setMapOpen(false);
        }}
      />
      <MiniMap
        mode={{ kind: 'follow', position }}
        open={mapOpen}
        onOpenChange={(o) => {
          setMapOpen(o);
          if (o && narrow()) setCluesOpen(false);
        }}
      />
    </StreetViewWalker>
  );
}
