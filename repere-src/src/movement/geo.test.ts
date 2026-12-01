import { describe, expect, it } from 'vitest';
import {
  applyRadialDeadZone,
  desiredHeading,
  headingDelta,
  joystickAngle,
  normalizeHeading,
  stepInterval,
  computeOffset,
  computeHeading,
  computeDistance,
  bboxAround,
} from './geo';
import { pickLink, pickNearby } from './MovementController';
import { azimuthToHeading, headingToBasicX, linksFromEdges, pitchToBasicY } from '../streetview/mapillary';
import { recordAnswer, successRate, type Progress } from '../game/progress';
import countries from '../data/countries.json';

describe('angles', () => {
  it('normalise dans [0, 360)', () => {
    expect(normalizeHeading(-90)).toBe(270);
    expect(normalizeHeading(720)).toBe(0);
    expect(normalizeHeading(365)).toBe(5);
  });
  it('écart angulaire le plus court', () => {
    expect(headingDelta(350, 10)).toBe(20);
    expect(headingDelta(10, 350)).toBe(20);
    expect(headingDelta(0, 180)).toBe(180);
  });
  it('angle du joystick : haut 0°, droite 90°, bas 180°, gauche 270°', () => {
    expect(joystickAngle({ x: 0, y: 1 })).toBe(0);
    expect(joystickAngle({ x: 1, y: 0 })).toBe(90);
    expect(joystickAngle({ x: 0, y: -1 })).toBe(180);
    expect(joystickAngle({ x: -1, y: 0 })).toBe(270);
  });
  it('cap voulu = regard + angle du joystick', () => {
    expect(desiredHeading(300, { x: 0, y: 1 })).toBe(300);
    expect(desiredHeading(300, { x: 1, y: 0 })).toBe(30);
    expect(desiredHeading(10, { x: 0, y: -0.5 })).toBe(190);
  });
});

describe('choix du lien', () => {
  const links = [
    { id: 'nord', heading: 2 },
    { id: 'est', heading: 88 },
    { id: 'sud', heading: 181 },
  ];
  it('prend le lien le plus proche du cap voulu', () => {
    expect(pickLink(links, 350)?.id).toBe('nord');
    expect(pickLink(links, 120)?.id).toBe('est');
  });
  it('respecte la tolérance de ±60°', () => {
    expect(pickLink(links, 270)).toBeNull();
    expect(pickLink(links, 241)?.id).toBe('sud');
    expect(pickLink(links, 242)).toBeNull();
  });
  it('ignore les caps invalides', () => {
    expect(pickLink([{ id: 'a', heading: Number.NaN }], 0)).toBeNull();
  });
});

describe('cadence des pas', () => {
  it('700 ms à peine poussé, 250 ms à fond', () => {
    expect(stepInterval(0.1)).toBe(Infinity);
    expect(stepInterval(0.18)).toBe(700);
    expect(stepInterval(1)).toBe(250);
    expect(stepInterval(0.6)).toBeGreaterThan(250);
    expect(stepInterval(0.6)).toBeLessThan(700);
  });
  it('zone morte de la manette', () => {
    expect(applyRadialDeadZone(0.1, 0.05)).toEqual({ x: 0, y: 0 });
    const v = applyRadialDeadZone(0, -1);
    expect(v.y).toBeCloseTo(-1);
  });
});

describe('progression', () => {
  it('score, série et taux de réussite', () => {
    let p: Progress = { score: 0, streak: 0, bestStreak: 0, countries: {} };
    p = recordAnswer(p, 'FR', true).progress;
    p = recordAnswer(p, 'FR', true).progress;
    expect(p.score).toBe(100 + 110);
    expect(p.streak).toBe(2);
    p = recordAnswer(p, 'FR', false).progress;
    expect(p.streak).toBe(0);
    expect(p.bestStreak).toBe(2);
    expect(successRate(p.countries.FR)).toBeCloseTo(2 / 3);
    expect(successRate(undefined)).toBeNull();
  });
});

describe('données pays', () => {
  const categories = ['conduite', 'plaques', 'bornes', 'marquage', 'poteaux', 'panneaux', 'langue', 'vegetation', 'voiture', 'domaine'];
  it('10 pays complets', () => {
    expect(countries).toHaveLength(10);
    for (const c of countries) {
      expect(c.bbox.west).toBeLessThan(c.bbox.east);
      expect(c.bbox.south).toBeLessThan(c.bbox.north);
      expect(c.cities.length).toBeGreaterThanOrEqual(4);
      for (const city of c.cities) {
        expect(city.lat).toBeGreaterThanOrEqual(c.bbox.south - 1);
        expect(city.lat).toBeLessThanOrEqual(c.bbox.north + 1);
        expect(city.lng).toBeGreaterThanOrEqual(c.bbox.west - 1);
        expect(city.lng).toBeLessThanOrEqual(c.bbox.east + 1);
      }
      expect(c.clues.map((k) => k.category).sort()).toEqual([...categories].sort());
    }
  });
});

describe('géométrie sphérique', () => {
  const paris = { lat: 48.8698, lng: 2.3075 };
  it('point à 15 m dans un cap, aller-retour cohérent', () => {
    for (const h of [0, 45, 90, 200, 300]) {
      const p = computeOffset(paris, 15, h);
      expect(computeDistance(paris, p)).toBeCloseTo(15, 3);
      expect(headingDelta(computeHeading(paris, p), h)).toBeLessThan(0.01);
    }
  });
  it('boîte autour d’un point', () => {
    const [w, s, e, n] = bboxAround(paris, 1000);
    expect(computeDistance({ lat: s, lng: paris.lng }, { lat: n, lng: paris.lng })).toBeCloseTo(2000, 0);
    expect(computeDistance({ lat: paris.lat, lng: w }, { lat: paris.lat, lng: e })).toBeCloseTo(2000, -1);
  });
});

describe('repli : image trouvée autour du point visé', () => {
  const here = { lat: 48.8698, lng: 2.3075 };
  const aim = computeOffset(here, 15, 90);
  const at = (d: number, h: number, id: string) => ({ id, ...computeOffset(here, d, h) });
  it('prend l’image la plus proche du point visé, devant', () => {
    const hits = [at(0, 0, 'ici'), at(12, 90, 'devant'), at(25, 95, 'loin'), at(14, 270, 'derriere')];
    expect(pickNearby(hits, here, 'ici', 90, aim)?.id).toBe('devant');
  });
  it('refuse ce qui fait reculer ou partir de travers', () => {
    expect(pickNearby([at(14, 270, 'derriere'), at(10, 180, 'sud')], here, 'ici', 90, aim)).toBeNull();
  });
});

describe('Mapillary', () => {
  it('azimut (antihoraire depuis l’est, radians) → cap boussole', () => {
    expect(azimuthToHeading(0)).toBeCloseTo(90);
    expect(azimuthToHeading(Math.PI / 2)).toBeCloseTo(0);
    expect(azimuthToHeading(Math.PI)).toBeCloseTo(270);
    expect(azimuthToHeading(-Math.PI / 2)).toBeCloseTo(180);
  });
  it('liens : seulement les vrais déplacements, sans doublon', () => {
    const edge = (target: string, direction: number, az: number) => ({ source: 's', target, data: { direction, worldMotionAzimuth: az } });
    const links = linksFromEdges({
      cached: true,
      edges: [edge('avant', 4, Math.PI / 2), edge('avant', 9, Math.PI / 2), edge('tourne', 7, 0), edge('pareil', 10, 0), edge('pano', 9, 0), edge('nan', 4, Number.NaN)],
    });
    expect(links.map((l) => l.id)).toEqual(['avant', 'pano']);
    expect(links[0].heading).toBeCloseTo(0);
    expect(links[1].heading).toBeCloseTo(90);
    expect(linksFromEdges({ cached: false, edges: [] })).toEqual([]);
  });
  it('cap → coordonnée horizontale de l’image à 360°', () => {
    expect(headingToBasicX(100, 100)).toBe(0);
    expect(headingToBasicX(190, 100)).toBeCloseTo(0.25);
    expect(headingToBasicX(10, 100)).toBeCloseTo(0.75);
    expect(headingToBasicX(99.9999999, 100)).toBeLessThan(1);
    expect(pitchToBasicY(0)).toBe(0.5);
    expect(pitchToBasicY(45)).toBe(0.25);
    expect(pitchToBasicY(-90)).toBe(0.95);
  });
});
