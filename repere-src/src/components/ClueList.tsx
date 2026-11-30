import { CATEGORY_LABELS, type Clue } from '../data/countries';

export function ClueList({ clues }: { clues: Clue[] }) {
  return (
    <ul className="clue-list">
      {clues.map((c) => {
        const cat = CATEGORY_LABELS[c.category];
        return (
          <li key={c.category} className="clue">
            <span className="clue-icon" aria-hidden="true">
              {cat.icon}
            </span>
            <span>
              <span className="clue-cat">{cat.label}</span>
              <br />
              <span className="clue-title">{c.title}</span>
            </span>
            <p className="clue-desc">{c.description}</p>
          </li>
        );
      })}
    </ul>
  );
}
