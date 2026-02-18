import type { Metric } from '../metrics/types';
import type { MetricContext, Vec2 } from '../types';

export interface BallSamplingResult {
  points: Vec2[];
  unbounded: boolean;
  warnings: string[];
}

interface DistanceProbe {
  value: number;
  valid: boolean;
}

function probeDistance(metric: Metric, center: Vec2, point: Vec2, ctx: MetricContext): DistanceProbe {
  if (metric.isValidPoint && !metric.isValidPoint(point, ctx)) {
    return { value: Number.POSITIVE_INFINITY, valid: false };
  }

  try {
    return { value: metric.distance(center, point, ctx), valid: true };
  } catch {
    return { value: Number.POSITIVE_INFINITY, valid: false };
  }
}

export function sampleMetricBallBoundary(
  metric: Metric,
  center: Vec2,
  radius: number,
  quality: number,
  ctx: MetricContext
): BallSamplingResult {
  if (metric.id === 'discreta') {
    if (radius >= 1) {
      return { points: [], unbounded: true, warnings: ['En métrica discreta, B(p,r) con r>=1 cubre todo R².'] };
    }
    return { points: [center], unbounded: false, warnings: [] };
  }

  if (radius <= 0) {
    return { points: [center], unbounded: false, warnings: [] };
  }

  const points: Vec2[] = [];
  const warnings: string[] = [];
  const diag = Math.hypot(ctx.worldBounds.xMax, ctx.worldBounds.yMax);
  const maxT = Math.max(12 * diag, radius * 32, 8);

  let unboundedRays = 0;
  let cutByDomain = 0;

  for (let i = 0; i < quality; i += 1) {
    const theta = (2 * Math.PI * i) / quality;
    const dir = { x: Math.cos(theta), y: Math.sin(theta) };

    let low = 0;
    let high = Math.max(radius, 0.25);
    let highProbe = probeDistance(metric, center, { x: center.x + dir.x * high, y: center.y + dir.y * high }, ctx);

    let guard = 0;
    while (highProbe.valid && highProbe.value < radius && high < maxT && guard < 32) {
      high *= 2;
      highProbe = probeDistance(metric, center, { x: center.x + dir.x * high, y: center.y + dir.y * high }, ctx);
      guard += 1;
    }

    if (!highProbe.valid) {
      cutByDomain += 1;
      continue;
    }

    if (highProbe.value < radius) {
      unboundedRays += 1;
      continue;
    }

    for (let iteration = 0; iteration < 45; iteration += 1) {
      const mid = (low + high) / 2;
      const pMid = { x: center.x + dir.x * mid, y: center.y + dir.y * mid };
      const probe = probeDistance(metric, center, pMid, ctx);

      if (!probe.valid || probe.value >= radius) {
        high = mid;
      } else {
        low = mid;
      }
    }

    const t = (low + high) / 2;
    points.push({ x: center.x + dir.x * t, y: center.y + dir.y * t });
  }

  const unbounded = unboundedRays > quality * 0.8;
  if (unbounded) {
    warnings.push('La bola parece no acotada para este radio en la métrica actual.');
  }

  if (cutByDomain > 0) {
    warnings.push('La bola fue recortada por el dominio válido de la métrica.');
  }

  if (points.length < 3 && !unbounded) {
    warnings.push('No se pudo aproximar el borde de la bola con la calidad actual.');
  }

  return { points, unbounded, warnings };
}
