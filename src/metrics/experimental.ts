import type { Metric } from './types';
import type { MetricContext, Vec2 } from '../types';
import { vecEquals } from '../types';
import { tierraMarDistanceWithPath } from './tierraMar';

function euclidean(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function wrappedDelta(delta: number, size: number): number {
  if (size <= 0) {
    return delta;
  }
  const half = size / 2;
  let v = ((delta + half) % size + size) % size - half;
  if (v === -half) {
    v = half;
  }
  return v;
}

function torusDistance(a: Vec2, b: Vec2, ctx: MetricContext): number {
  const width = 2 * ctx.worldBounds.xMax;
  const height = 2 * ctx.worldBounds.yMax;
  const dx = wrappedDelta(b.x - a.x, width);
  const dy = wrappedDelta(b.y - a.y, height);
  return Math.hypot(dx, dy);
}

function stripDistance(a: Vec2, b: Vec2, ctx: MetricContext): number {
  const width = 2 * ctx.worldBounds.xMax;
  const dx = wrappedDelta(b.x - a.x, width);
  const dy = b.y - a.y;
  return Math.hypot(dx, dy);
}

function hyperbolicDistance(a: Vec2, b: Vec2): number {
  const normA2 = a.x * a.x + a.y * a.y;
  const normB2 = b.x * b.x + b.y * b.y;
  if (normA2 >= 1 || normB2 >= 1) {
    throw new Error('Punto fuera del disco de Poincaré (||p|| < 1).');
  }
  const euclid2 = (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  const denom = (1 - normA2) * (1 - normB2);
  const arg = 1 + (2 * euclid2) / denom;
  return Math.acosh(Math.max(arg, 1));
}

function squareFarDistance(a: Vec2, b: Vec2): number {
  const dx = Math.abs(a.x - b.x);
  const dy = Math.abs(a.y - b.y);
  return Math.max(dx, dy) + 0.25 * Math.min(dx, dy);
}

function plateauDistance(a: Vec2, b: Vec2): number {
  const inPlateauA = Math.abs(a.x) <= 2 && Math.abs(a.y) <= 2;
  const inPlateauB = Math.abs(b.x) <= 2 && Math.abs(b.y) <= 2;
  const base = euclidean(a, b);
  const factor = inPlateauA && inPlateauB ? 0.75 : inPlateauA || inPlateauB ? 1.2 : 1;
  return base * factor;
}

export const experimentalMetrics: Metric[] = [
  {
    id: 'radial',
    name: 'Radial',
    formulaText: `if p = q\n  then 0\n  else e(0,p) + e(0,q)`,
    distance: (a, b) => {
      if (vecEquals(a, b)) {
        return 0;
      }
      return Math.hypot(a.x, a.y) + Math.hypot(b.x, b.y);
    }
  },
  {
    id: 'puerta',
    name: 'Puerta',
    formulaText: `if (p1<0 and q1>=0) or (q1<0 and p1>=0)\n  then sqrt(p1^2+p2^2) + sqrt(q1^2+q2^2)\n  else sqrt((p1-q1)^2 + (p2-q2)^2)`,
    distance: (a, b) => {
      const crosses = (a.x < 0 && b.x >= 0) || (b.x < 0 && a.x >= 0);
      if (crosses) {
        return Math.hypot(a.x, a.y) + Math.hypot(b.x, b.y);
      }
      return euclidean(a, b);
    },
    path: (a, b) => {
      const crosses = (a.x < 0 && b.x >= 0) || (b.x < 0 && a.x >= 0);
      return crosses ? [a, { x: 0, y: 0 }, b] : [a, b];
    }
  },
  {
    id: 'tierra-mar',
    name: 'Tierra-Mar',
    formulaText: `if p and q están en la misma región (y>=0 o y<0)\n  then e(p,q)\n  else min_{x en R} ( e(p,(x,0)) + e((x,0),q) )`,
    distance: (a, b, ctx) => tierraMarDistanceWithPath(a, b, ctx).distance,
    path: (a, b, ctx) => {
      const result = tierraMarDistanceWithPath(a, b, ctx);
      return result.crossing ? [a, result.crossing, b] : [a, b];
    },
    notes: 'Frontera mar/tierra: y=0. El cruce óptimo X* se aproxima con optimización 1D.'
  },
  {
    id: 'plano-hiperbolico',
    name: 'Plano Hiperbólico',
    formulaText: `if ||p||<1 and ||q||<1\n  then arcosh(1 + 2||p-q||^2 / ((1-||p||^2)(1-||q||^2)))\n  else error`,
    distance: (a, b) => hyperbolicDistance(a, b),
    isValidPoint: (p) => p.x * p.x + p.y * p.y < 1,
    notes: 'Disco de Poincaré: dominio restringido a ||p||<1.'
  },
  {
    id: 'cuadrado-alejado',
    name: 'Cuadrado Alejado',
    formulaText: `d(p,q)=max(|dx|,|dy|) + 0.25*min(|dx|,|dy|)`,
    distance: (a, b) => squareFarDistance(a, b)
  },
  {
    id: 'region-meseta',
    name: 'Región en Meseta',
    formulaText: `d(p,q)=e(p,q)*factor(x,y)`,
    distance: (a, b) => plateauDistance(a, b),
    experimental: true
  },
  {
    id: 'toro-llano',
    name: 'Toro Llano',
    formulaText: `d(p,q)=sqrt(wrap(dx,W)^2 + wrap(dy,H)^2)`,
    distance: (a, b, ctx) => torusDistance(a, b, ctx)
  },
  {
    id: 'tira-perdida',
    name: 'Tira Perdida',
    formulaText: `d(p,q)=sqrt(wrap(dx,W)^2 + dy^2)`,
    distance: (a, b, ctx) => stripDistance(a, b, ctx)
  }
];
