import { COUNTRIES, countryById } from '../data/countries';
import type { Route } from '../router';

/** Choix du pays, puis du pays entier ou d'une ville. */
export function FreeWalkSetup({ countryId, go, back }: { countryId?: string; go: (r: Route, replace?: boolean) => void; back: () => void }) {
  const selected = countryId ? countryById(countryId) : undefined;
  return (
    <main className="page">
      <div className="page-inner">
        <header className="page-header">
          <button className="icon-btn" onClick={back} aria-label="Retour">←</button>
          <h1>Balade libre</h1>
        </header>
        <p className="muted">Choisis un pays : tu arriveras à un endroit au hasard où des images à 360° existent.</p>
        <div className="place-grid">
          {COUNTRIES.map((c) => (
            <button
              key={c.id}
              className={`chip${c.id === countryId ? ' is-active' : ''}`}
              onClick={() => go({ name: 'free-setup', countryId: c.id }, true)}
              aria-pressed={c.id === countryId}
            >
              <span className="flag" aria-hidden="true">{c.flag}</span>
              {c.name}
            </button>
          ))}
        </div>
        {selected && (
          <section className="card" style={{ display: 'grid', gap: 12 }}>
            <h2 style={{ fontSize: 18 }}>{selected.flag} {selected.name}</h2>
            <button className="btn btn-primary btn-block" onClick={() => go({ name: 'free', countryId: selected.id })} data-testid="go-country">
              🎲 N’importe où dans le pays
            </button>
            <div>
              <p className="muted" style={{ margin: '0 0 8px' }}>Ou autour d’une ville :</p>
              <div className="city-list">
                {selected.cities.map((city) => (
                  <button key={city.name} className="chip" onClick={() => go({ name: 'free', countryId: selected.id, city: city.name })}>
                    {city.name}
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
