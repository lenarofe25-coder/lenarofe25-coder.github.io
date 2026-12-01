import { useEffect, useMemo, useState } from 'react';
import { ClueList } from '../components/ClueList';
import { CluesPanel } from '../components/CluesPanel';
import { Loading } from '../components/Loading';
import { MiniMap, type MiniMapMode } from '../components/MiniMap';
import { StreetWalker } from '../components/StreetWalker';
import { CATEGORY_LABELS, COUNTRIES, WHAT_TO_LOOK_AT, countryById, type Clue, type ClueCategory, type Country } from '../data/countries';
import { successRate, type Progress } from '../game/progress';
import type { Target } from '../game/randomLocation';
import { useSpot } from '../game/useSpot';

/** Les pays les moins maîtrisés reviennent plus souvent ; jamais deux fois de suite le même. */
function pickCountry(progress: Progress, exclude?: string): Country {
  const pool = COUNTRIES.filter((c) => c.id !== exclude);
  const weights = pool.map((c) => 1.3 - (successRate(progress.countries[c.id]) ?? 0.5));
  let r = Math.random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r <= 0) return pool[i];
  }
  return pool[pool.length - 1];
}

function shuffle<T>(list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function makeChoices(answer: Country): Country[] {
  const others = shuffle(COUNTRIES.filter((c) => c.id !== answer.id)).slice(0, 3);
  return shuffle([answer, ...others]);
}

const LOOK_AT: Clue[] = (Object.keys(WHAT_TO_LOOK_AT) as ClueCategory[]).map((category) => ({
  category,
  title: CATEGORY_LABELS[category].label,
  description: WHAT_TO_LOOK_AT[category],
}));

type Phase = 'walk' | 'guess' | 'result';
interface Result {
  guessId: string;
  correct: boolean;
  points: number;
}

const wide = () => window.matchMedia('(min-width: 900px)').matches;
/** Sur téléphone, indices et carte ne tiennent pas ensemble : ouvrir l'un replie l'autre. */
const narrow = () => window.matchMedia('(max-width: 699px)').matches;

interface Props {
  progress: Progress;
  onAnswer: (countryId: string, correct: boolean) => number;
  back: () => void;
}

export function Quiz({ progress, onAnswer, back }: Props) {
  const [round, setRound] = useState(1);
  const [answer, setAnswer] = useState<Country>(() => pickCountry(progress));
  const target = useMemo<Target>(() => ({ kind: 'country', country: answer }), [answer]);
  const spot = useSpot(target, round);
  const choices = useMemo(() => makeChoices(answer), [answer, round]);

  const [phase, setPhase] = useState<Phase>('walk');
  const [result, setResult] = useState<Result | null>(null);
  const [mapSelected, setMapSelected] = useState<string | null>(null);
  const [mapOutside, setMapOutside] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [mapLarge, setMapLarge] = useState(false);
  const [cluesOpen, setCluesOpen] = useState(wide);
  const [sheetCollapsed, setSheetCollapsed] = useState(false);
  const [roundScore, setRoundScore] = useState({ correct: 0, played: 0 });

  // Pays sans image trouvée : on passe à un autre, sans pénalité (3 fois au plus d'affilée).
  const [failures, setFailures] = useState(0);
  useEffect(() => {
    if (spot.status === 'ready') setFailures(0);
    if (spot.status !== 'error' || spot.auth) return;
    setFailures((f) => {
      if (f < 3) setAnswer((a) => pickCountry(progress, a.id));
      return f + 1;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spot.status]);

  const submit = (guessId: string) => {
    if (result) return;
    const correct = guessId === answer.id;
    const points = onAnswer(answer.id, correct);
    setResult({ guessId, correct, points });
    setRoundScore((s) => ({ correct: s.correct + (correct ? 1 : 0), played: s.played + 1 }));
    setPhase('result');
    setSheetCollapsed(false);
    setMapLarge(false);
    setMapOpen(true);
    setCluesOpen(false);
  };

  const nextRound = () => {
    setResult(null);
    setMapSelected(null);
    setMapOutside(false);
    setPhase('walk');
    setMapOpen(false);
    setMapLarge(false);
    setAnswer((a) => pickCountry(progress, a.id));
    setRound((r) => r + 1);
  };

  const openMapGuess = () => {
    setPhase('guess');
    if (narrow()) setCluesOpen(false);
    setMapOpen(true);
    setMapLarge(true);
  };

  if (spot.status === 'error' && (spot.auth || failures > 3)) {
    return (
      <div className="center-screen">
        <div className="card" role="alert">
          <p>{spot.auth ? spot.message : 'Impossible de trouver des images en ce moment (réseau ou Mapillary indisponible).'}</p>
          <div className="row">
            <button className="btn" onClick={back}>← Retour</button>
            {!spot.auth && (
              <button
                className="btn btn-primary"
                onClick={() => {
                  setFailures(0);
                  setRound((r) => r + 1);
                }}
              >
                Réessayer
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }
  if (spot.status !== 'ready' || spot.searching) return <Loading text="Téléportation vers un lieu mystère…" />;

  const mapMode: MiniMapMode =
    phase === 'result' && result
      ? { kind: 'reveal', answer, spot: spot.spot, guessId: result.guessId }
      : {
          kind: 'guess',
          countries: COUNTRIES,
          selectedId: mapSelected,
          onSelect: (id) => {
            setMapSelected(id);
            setMapOutside(id == null);
            if (id) setPhase('guess');
          },
        };
  const selectedCountry = mapSelected ? countryById(mapSelected) : undefined;
  const mapHint =
    phase === 'result'
      ? undefined
      : mapOutside
        ? 'Ce pays ne fait pas partie du quiz : choisis un pays en surbrillance.'
        : 'Touche le pays où tu penses être.';

  return (
    <StreetWalker imageId={spot.spot.imageId} initialHeading={spot.spot.heading}>
      <div className="hud-top">
        <button className="icon-btn" onClick={back} aria-label="Quitter le quiz">←</button>
        <div className="hud-title hud-score" data-testid="quiz-hud">
          <strong>Manche {round}</strong>
          <span className="muted"> · {progress.score} pts · série {progress.streak}</span>
        </div>
        {phase === 'walk' && (
          <button className="btn btn-primary" onClick={() => setPhase('guess')} data-testid="guess-open">
            Je devine
          </button>
        )}
      </div>

      <CluesPanel
        title={phase === 'result' ? `Indices : ${answer.name}` : 'Que regarder ?'}
        clues={phase === 'result' ? answer.clues : LOOK_AT}
        open={cluesOpen}
        onOpenChange={(o) => {
          setCluesOpen(o);
          if (o && narrow()) setMapOpen(false);
        }}
      />

      <MiniMap
        mode={mapMode}
        open={mapOpen}
        onOpenChange={(o) => {
          setMapOpen(o);
          if (!o) setMapLarge(false);
          if (o && narrow()) setCluesOpen(false);
        }}
        large={mapLarge}
        hint={mapHint}
      />

      {phase === 'guess' && (
        <section className="sheet" aria-label="Ta réponse" data-testid="guess-sheet">
          <div className="result-banner" style={{ justifyContent: 'space-between' }}>
            <h2>Quel est ce pays ?</h2>
            <button className="icon-btn" style={{ width: 36, height: 36, fontSize: 14 }} onClick={() => setPhase('walk')} aria-label="Continuer à chercher">
              ✕
            </button>
          </div>
          <div className="choices">
            {choices.map((c) => (
              <button key={c.id} className="btn choice" onClick={() => submit(c.id)}>
                <span className="flag" aria-hidden="true">{c.flag}</span> {c.name}
              </button>
            ))}
          </div>
          {selectedCountry ? (
            <button className="btn btn-primary btn-block" onClick={() => submit(selectedCountry.id)} data-testid="map-confirm">
              Valider sur la carte : {selectedCountry.flag} {selectedCountry.name}
            </button>
          ) : (
            <button className="btn btn-block" onClick={openMapGuess} data-testid="map-guess">
              🗺️ Ou choisir sur la carte
            </button>
          )}
        </section>
      )}

      {phase === 'result' && result && (
        <section className="sheet" aria-label="Résultat" data-testid="result-sheet" aria-live="polite">
          <div className="result-banner">
            <span className="big" aria-hidden="true">{result.correct ? '🎉' : '🧐'}</span>
            <div style={{ flex: 1 }}>
              <h2 className={result.correct ? 'result-good' : 'result-bad'}>
                {result.correct ? `Bravo ! +${result.points} pts` : 'Raté !'}
              </h2>
              <div>
                {result.correct ? 'C’était bien' : `Tu as dit ${countryById(result.guessId)?.name}, c’était`}{' '}
                <strong>
                  {answer.flag} {answer.name}
                </strong>
              </div>
              <div className="muted" style={{ fontSize: 13 }}>
                Cette partie : {roundScore.correct}/{roundScore.played} · série {progress.streak}
              </div>
            </div>
            <button
              className="icon-btn"
              style={{ width: 36, height: 36, fontSize: 14 }}
              onClick={() => setSheetCollapsed((c) => !c)}
              aria-label={sheetCollapsed ? 'Déplier' : 'Replier pour regarder'}
              aria-expanded={!sheetCollapsed}
            >
              {sheetCollapsed ? '▲' : '▼'}
            </button>
          </div>
          {!sheetCollapsed && (
            <>
              <p className="muted" style={{ margin: 0 }}>
                Ce qui permettait de le reconnaître (balade-toi encore pour le repérer) :
              </p>
              <ClueList clues={answer.clues} />
            </>
          )}
          <div className="row">
            <button className="btn" onClick={() => setSheetCollapsed(true)} hidden={sheetCollapsed}>
              Regarder encore
            </button>
            <button className="btn btn-primary" onClick={nextRound} data-testid="next-round">
              Manche suivante →
            </button>
          </div>
        </section>
      )}
    </StreetWalker>
  );
}
