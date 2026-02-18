import { describe, expect, it } from 'vitest';
import { getMetricById } from '../src/metrics';
import type { MetricContext } from '../src/types';

const ctx: MetricContext = {
  worldBounds: { xMax: 10, yMax: 10 }
};

describe('Métricas requeridas', () => {
  it('euclídea: d((0,0),(3,4))=5', () => {
    const metric = getMetricById('euclidea');
    expect(metric.distance({ x: 0, y: 0 }, { x: 3, y: 4 }, ctx)).toBeCloseTo(5, 10);
  });

  it('discreta: d(a,a)=0 y d(a,b)=1', () => {
    const metric = getMetricById('discreta');
    const a = { x: 1.25, y: -0.5 };
    const b = { x: 1.2, y: -0.5 };
    expect(metric.distance(a, a, ctx)).toBe(0);
    expect(metric.distance(a, b, ctx)).toBe(1);
  });

  it('correos L1: d((0,0),(2,-3))=5', () => {
    const metric = getMetricById('correos');
    expect(metric.distance({ x: 0, y: 0 }, { x: 2, y: -3 }, ctx)).toBe(5);
  });

  it('ascensor L∞: d((0,0),(2,-3))=3', () => {
    const metric = getMetricById('ascensor');
    expect(metric.distance({ x: 0, y: 0 }, { x: 2, y: -3 }, ctx)).toBe(3);
  });

  it('radial: d(p,p)=0 y d((3,4),(6,8))=15', () => {
    const metric = getMetricById('radial');
    expect(metric.distance({ x: 3, y: 4 }, { x: 3, y: 4 }, ctx)).toBe(0);
    expect(metric.distance({ x: 3, y: 4 }, { x: 6, y: 8 }, ctx)).toBe(15);
  });

  it('puerta: cruza x=0 -> pasa por origen', () => {
    const metric = getMetricById('puerta');
    expect(metric.distance({ x: -1, y: 0 }, { x: 1, y: 0 }, ctx)).toBeCloseTo(2, 10);
    expect(metric.distance({ x: -1, y: 0 }, { x: -2, y: 0 }, ctx)).toBeCloseTo(1, 10);
  });

  it('tierra-mar: al cruzar frontera usa minimización y d >= euclídea directa', () => {
    const metric = getMetricById('tierra-mar');
    const p = { x: -4, y: -3 };
    const q = { x: 5, y: 4 };
    const direct = Math.hypot(p.x - q.x, p.y - q.y);
    const distance = metric.distance(p, q, ctx);

    expect(distance).toBeGreaterThanOrEqual(direct - 1e-8);

    const path = metric.path?.(p, q, ctx);
    expect(path).toBeDefined();
    expect((path ?? []).length).toBeGreaterThanOrEqual(3);
  });
});
