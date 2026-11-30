import { ClueList } from '../components/ClueList';
import { COUNTRIES, countryById } from '../data/countries';
import { masteryColor, successRate, type Progress } from '../game/progress';
import type { Route } from '../router';

function Mastery({ progress, id }: { progress: Progress; id: string }) {
  const stats = progress.countries[id];
  const rate = successRate(stats);
  return (
    <div style={{ display: 'grid', gap: 4 }}>
      <div className="mastery-bar" aria-hidden="true">
        <div style={{ width: `${rate == null ? 0 : Math.max(4, rate * 100)}%`, background: masteryColor(rate) }} />
      </div>
      <span className="muted" style={{ fontSize: 12 }}>
        {rate == null ? 'Pas encore joué au quiz' : `${Math.round(rate * 100)} % de réussite (${stats.correct}/${stats.attempts})`}
      </span>
    </div>
  );
}

export function Countries({ progress, go, back }: { progress: Progress; go: (r: Route) => void; back: () => void }) {
  return (
    <main className="page">
      <div className="page-inner">
        <header className="page-header">
          <button className="icon-btn" onClick={back} aria-label="Retour">←</button>
          <h1>Fiches pays</h1>
        </header>
        <div className="mode-list">
          {COUNTRIES.map((c) => (
            <button key={c.id} className="mode-card" onClick={() => go({ name: 'country', countryId: c.id })}>
              <span className="mode-icon" aria-hidden="true">{c.flag}</span>
              <span style={{ flex: 1, display: 'grid', gap: 6 }}>
                <strong>{c.name}</strong>
                <Mastery progress={progress} id={c.id} />
              </span>
            </button>
          ))}
        </div>
      </div>
    </main>
  );
}

export function CountrySheet({ id, progress, go, back }: { id: string; progress: Progress; go: (r: Route) => void; back: () => void }) {
  const c = countryById(id);
  if (!c) {
    return (
      <main className="page">
        <div className="page-inner">
          <p>Pays inconnu.</p>
          <button className="btn" onClick={back}>← Retour</button>
        </div>
      </main>
    );
  }
  return (
    <main className="page">
      <div className="page-inner">
        <header className="page-header">
          <button className="icon-btn" onClick={back} aria-label="Retour">←</button>
          <h1>{c.flag} {c.name}</h1>
        </header>
        <Mastery progress={progress} id={c.id} />
        <button className="btn btn-primary btn-block" onClick={() => go({ name: 'free', countryId: c.id })}>
          🚶 Se balader en {c.name}
        </button>
        <section style={{ display: 'grid', gap: 8 }}>
          <h2 style={{ fontSize: 17 }}>Les indices</h2>
          <ClueList clues={c.clues} />
        </section>
        <section className="card" style={{ display: 'grid', gap: 8 }}>
          <h2 style={{ fontSize: 17 }}>Villes principales</h2>
          <div className="city-list">
            {c.cities.map((city) => (
              <button key={city.name} className="chip" onClick={() => go({ name: 'free', countryId: c.id, city: city.name })}>
                📍 {city.name}
              </button>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
