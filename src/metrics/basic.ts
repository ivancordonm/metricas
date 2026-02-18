import type { Metric } from './types';
import type { Vec2 } from '../types';
import { vecEquals } from '../types';

function euclideanDistance(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function manhattanDistance(a: Vec2, b: Vec2): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

function chebyshevDistance(a: Vec2, b: Vec2): number {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
}

export const basicMetrics: Metric[] = [
  {
    id: 'euclidea',
    name: 'Euclídea',
    formulaText: `if p = q\n  then 0\n  else sqrt((p1-q1)^2 + (p2-q2)^2)`,
    distance: (a, b) => euclideanDistance(a, b),
    notes: 'Norma L2 clásica.'
  },
  {
    id: 'discreta',
    name: 'Discreta',
    formulaText: `if p = q\n  then 0\n  else 1`,
    distance: (a, b) => (vecEquals(a, b) ? 0 : 1),
    notes: 'B(p,r): r<1 sólo centro; r>=1 todo R².'
  },
  {
    id: 'correos',
    name: 'De Correos',
    formulaText: `if p = q\n  then 0\n  else |p1-q1| + |p2-q2|`,
    distance: (a, b) => manhattanDistance(a, b),
    notes: 'Métrica Manhattan (L1).'
  },
  {
    id: 'ascensor',
    name: 'Del Ascensor',
    formulaText: `if p = q\n  then 0\n  else max(|p1-q1|, |p2-q2|)`,
    distance: (a, b) => chebyshevDistance(a, b),
    notes: 'Métrica Chebyshev (L∞).'
  }
];
