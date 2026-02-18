import type { MetricContext, Vec2 } from '../types';

function euclidean(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function crossingCost(p: Vec2, q: Vec2, x: number): number {
  const cross = { x, y: 0 };
  return euclidean(p, cross) + euclidean(cross, q);
}

function optimizeCrossingX(p: Vec2, q: Vec2, ctx: MetricContext): number {
  const maxX = Math.max(
    Math.abs(p.x),
    Math.abs(q.x),
    ctx.worldBounds.xMax,
    1
  );

  let lo = -2 * maxX;
  let hi = 2 * maxX;

  for (let i = 0; i < 70; i += 1) {
    const m1 = lo + (hi - lo) / 3;
    const m2 = hi - (hi - lo) / 3;
    const f1 = crossingCost(p, q, m1);
    const f2 = crossingCost(p, q, m2);
    if (f1 <= f2) {
      hi = m2;
    } else {
      lo = m1;
    }
  }

  return (lo + hi) / 2;
}

export interface TierraMarResult {
  distance: number;
  crossing: Vec2 | null;
}

export function tierraMarDistanceWithPath(p: Vec2, q: Vec2, ctx: MetricContext): TierraMarResult {
  const sameRegion = (p.y >= 0 && q.y >= 0) || (p.y < 0 && q.y < 0);
  if (sameRegion) {
    return {
      distance: euclidean(p, q),
      crossing: null
    };
  }

  const xStar = optimizeCrossingX(p, q, ctx);
  const crossing = { x: xStar, y: 0 };

  return {
    distance: euclidean(p, crossing) + euclidean(crossing, q),
    crossing
  };
}
