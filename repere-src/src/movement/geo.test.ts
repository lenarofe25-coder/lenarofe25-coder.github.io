import { describe, expect, it } from 'vitest';
import {
  applyRadialDeadZone,
  desiredHeading,
  headingDelta,
  joystickAngle,
  normalizeHeading,
  pickLink,
  stepInterval,
} from './geo';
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
    { pano: 'nord', heading: 2 },
    { pano: 'est', heading: 88 },
    { pano: 'sud', heading: 181 },
  ];
  it('prend le lien le plus proche du cap voulu', () => {
    expect(pickLink(links, 350)?.pano).toBe('nord');
    expect(pickLink(links, 120)?.pano).toBe('est');
  });
  it('respecte la tolérance de ±60°', () => {
    expect(pickLink(links, 270)).toBeNull();
    expect(pickLink(links, 241)?.pano).toBe('sud');
    expect(pickLink(links, 242)).toBeNull();
  });
  it('ignore les liens incomplets', () => {
    expect(pickLink([null, { pano: '', heading: 0 }, { pano: 'a', heading: null }], 0)).toBeNull();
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
