import { useState } from 'react';
import { MasteryLegend, WorldMap } from '../components/WorldMap';
import { COUNTRIES } from '../data/countries';
import { successRate, type Progress } from '../game/progress';
import type { Route } from '../router';

interface Props {
  progress: Progress;
  reset: () => void;
  go: (r: Route) => void;
  back: () => void;
}

export function ProgressScreen({ progress, reset, go, back }: Props) {
  const [confirming, setConfirming] = useState(false);
  const totals = Object.values(progress.countries).reduce(
    (t, s) => ({ attempts: t.attempts + s.attempts, correct: t.correct + s.correct }),
    { attempts: 0, correct: 0 },
  );
  const rows = [...COUNTRIES].sort(
    (a, b) => (successRate(progress.countries[b.id]) ?? -1) - (successRate(progress.countries[a.id]) ?? -1),
  );
  return (
    <main className="page">
      <div className="page-inner">
        <header className="page-header">
          <button className="icon-btn" onClick={back} aria-label="Retour">←</button>
          <h1>Progression</h1>
        </header>
        <div className="stats-row">
          <div className="stat"><strong>{progress.score}</strong><span>Score</span></div>
          <div className="stat"><strong>{progress.bestStreak}</strong><span>Meilleure série</span></div>
          <div className="stat">
            <strong>{totals.attempts ? `${Math.round((totals.correct / totals.attempts) * 100)} %` : '–'}</strong>
            <span>Réussite ({totals.correct}/{totals.attempts})</span>
          </div>
        </div>
        <WorldMap progress={progress} onSelect={(id) => go({ name: 'country', countryId: id })} />
        <MasteryLegend />
        <table className="progress-table">
          <thead>
            <tr>
              <th>Pays</th>
              <th className="num">Bonnes</th>
              <th className="num">Jouées</th>
              <th className="num">Réussite</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => {
              const s = progress.countries[c.id];
              const rate = successRate(s);
              return (
                <tr key={c.id}>
                  <td>{c.flag} {c.name}</td>
                  <td className="num">{s?.correct ?? 0}</td>
                  <td className="num">{s?.attempts ?? 0}</td>
                  <td className="num">{rate == null ? '–' : `${Math.round(rate * 100)} %`}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="row">
          <button className="btn btn-primary" onClick={() => go({ name: 'quiz' })}>Jouer au quiz</button>
          {confirming ? (
            <button className="btn" style={{ borderColor: 'var(--bad)', color: 'var(--bad)' }} onClick={() => { reset(); setConfirming(false); }}>
              Confirmer l’effacement
            </button>
          ) : (
            <button className="btn" onClick={() => setConfirming(true)}>Remettre à zéro</button>
          )}
        </div>
      </div>
    </main>
  );
}
