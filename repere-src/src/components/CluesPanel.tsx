import type { Clue } from '../data/countries';
import { ClueList } from './ClueList';

interface Props {
  title: string;
  clues: Clue[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Panneau d'indices repliable affiché par-dessus la balade. */
export function CluesPanel({ title, clues, open, onOpenChange }: Props) {
  if (!open) {
    return (
      <button
        className="icon-btn clues-toggle"
        onClick={() => onOpenChange(true)}
        aria-label="Afficher les indices"
        title="Indices"
      >
        💡
      </button>
    );
  }
  return (
    <section className="clues-panel" aria-label={title}>
      <header>
        <span>💡 {title}</span>
        <button className="icon-btn" style={{ width: 34, height: 34, fontSize: 14 }} onClick={() => onOpenChange(false)} aria-label="Replier les indices">
          ✕
        </button>
      </header>
      <ClueList clues={clues} />
    </section>
  );
}
