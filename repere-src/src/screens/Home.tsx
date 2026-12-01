import type { Progress } from '../game/progress';
import type { Route } from '../router';

const MODES: { route: Route; icon: string; title: string; text: string; testId: string }[] = [
  { route: { name: 'free-setup' }, icon: '🚶', title: 'Balade libre', text: 'Choisis un pays ou une ville et promène-toi.', testId: 'mode-balade' },
  { route: { name: 'quiz' }, icon: '❓', title: 'Quiz', text: 'Un lieu au hasard : à toi de trouver le pays.', testId: 'mode-quiz' },
  { route: { name: 'countries' }, icon: '📖', title: 'Fiches pays', text: 'Les indices qui trahissent chaque pays.', testId: 'mode-fiches' },
  { route: { name: 'progress' }, icon: '🌍', title: 'Progression', text: 'Ta carte du monde et tes scores.', testId: 'mode-progression' },
];

export function Home({ progress, go }: { progress: Progress; go: (r: Route) => void }) {
  return (
    <main className="page">
      <div className="page-inner">
        <header className="hero">
          <div className="hero-logo" aria-hidden="true">🧭</div>
          <h1>Repère</h1>
          <p className="muted">Apprends à reconnaître un pays grâce aux détails vus depuis la rue.</p>
        </header>

        <div className="stats-row">
          <div className="stat"><strong>{progress.score}</strong><span>Score</span></div>
          <div className="stat"><strong>{progress.streak}</strong><span>Série en cours</span></div>
          <div className="stat"><strong>{progress.bestStreak}</strong><span>Meilleure série</span></div>
        </div>

        <nav className="mode-list" aria-label="Modes de jeu">
          {MODES.map((m) => (
            <button key={m.title} className="mode-card" onClick={() => go(m.route)} data-testid={m.testId}>
              <span className="mode-icon" aria-hidden="true">{m.icon}</span>
              <span>
                <strong>{m.title}</strong>
                <span>{m.text}</span>
              </span>
            </button>
          ))}
        </nav>

        <section className="card help">
          <strong>Se déplacer</strong>
          <ul>
            <li><strong>Tactile</strong> : joystick gauche pour marcher (plus il est poussé, plus on va vite), joystick droit ou glisser sur l’image pour regarder.</li>
            <li><strong>Clavier</strong> : <kbd>Z</kbd><kbd>Q</kbd><kbd>S</kbd><kbd>D</kbd> ou <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> pour marcher, <kbd>←</kbd> <kbd>→</kbd> pour tourner, <kbd>Maj</kbd> pour aller plus vite.</li>
            <li><strong>Souris</strong> : glisser pour regarder autour.</li>
            <li><strong>Manette</strong> : stick gauche pour marcher, stick droit pour regarder.</li>
          </ul>
        </section>
        <p className="muted" style={{ fontSize: 12, textAlign: 'center' }}>
          Images à 360° © leurs auteurs sur Mapillary (CC BY-SA), affichées via MapillaryJS. Carte © OpenStreetMap, CARTO.
        </p>
      </div>
    </main>
  );
}
