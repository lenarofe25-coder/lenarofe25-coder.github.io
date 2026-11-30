import { useMemo } from 'react';
import { geoEqualEarth, geoPath } from 'd3-geo';
import { COUNTRIES } from '../data/countries';
import { WORLD } from '../game/geography';
import { masteryColor, successRate, type Progress } from '../game/progress';

const WIDTH = 960;
const HEIGHT = 470;

/** Carte du monde où chaque pays du jeu prend la couleur de sa maîtrise. */
export function WorldMap({ progress, onSelect }: { progress: Progress; onSelect?: (id: string) => void }) {
  const paths = useMemo(() => {
    const projection = geoEqualEarth().fitExtent(
      [
        [8, 8],
        [WIDTH - 8, HEIGHT - 8],
      ],
      { type: 'Sphere' },
    );
    const path = geoPath(projection);
    return WORLD.features
      .filter((f) => f.properties?.name !== 'Antarctica')
      .map((f) => ({ iso: String(f.id), name: f.properties?.name ?? '', d: path(f) ?? '' }));
  }, []);
  const byIso = new Map(COUNTRIES.map((c) => [c.iso, c]));

  return (
    <svg className="world-map" viewBox={`0 0 ${WIDTH} ${HEIGHT - 60}`} role="img" aria-label="Carte de maîtrise par pays">
      {paths.map((p, i) => {
        const country = byIso.get(p.iso);
        if (!country) return <path key={i} d={p.d} fill="#1c2531" />;
        const stats = progress.countries[country.id];
        const rate = successRate(stats);
        return (
          <path
            key={i}
            d={p.d}
            fill={masteryColor(rate)}
            style={{ cursor: onSelect ? 'pointer' : undefined }}
            onClick={() => onSelect?.(country.id)}
            data-country={country.id}
          >
            <title>
              {country.name} : {rate == null ? 'pas encore joué' : `${Math.round(rate * 100)} % (${stats.correct}/${stats.attempts})`}
            </title>
          </path>
        );
      })}
    </svg>
  );
}

export function MasteryLegend() {
  return (
    <div className="legend">
      <span><i style={{ background: masteryColor(null) }} />Pas encore joué</span>
      <span><i style={{ background: masteryColor(0) }} />0 %</span>
      <span><i style={{ background: masteryColor(0.5) }} />50 %</span>
      <span><i style={{ background: masteryColor(1) }} />100 %</span>
    </div>
  );
}
