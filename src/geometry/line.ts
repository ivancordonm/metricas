import type { Vec2 } from '../types';

export interface Rect {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

function inside(value: number, min: number, max: number): boolean {
  return value >= min - 1e-9 && value <= max + 1e-9;
}

function dedupe(points: Vec2[]): Vec2[] {
  const out: Vec2[] = [];
  for (const point of points) {
    if (!out.some((p) => Math.hypot(p.x - point.x, p.y - point.y) < 1e-7)) {
      out.push(point);
    }
  }
  return out;
}

export function clipInfiniteLineToRect(a: Vec2, b: Vec2, rect: Rect): [Vec2, Vec2] | null {
  const dx = b.x - a.x;
  const dy = b.y - a.y;

  if (Math.abs(dx) < 1e-12 && Math.abs(dy) < 1e-12) {
    return null;
  }

  const hits: Vec2[] = [];

  if (Math.abs(dx) > 1e-12) {
    const tMinX = (rect.minX - a.x) / dx;
    const yAtMinX = a.y + tMinX * dy;
    if (inside(yAtMinX, rect.minY, rect.maxY)) {
      hits.push({ x: rect.minX, y: yAtMinX });
    }

    const tMaxX = (rect.maxX - a.x) / dx;
    const yAtMaxX = a.y + tMaxX * dy;
    if (inside(yAtMaxX, rect.minY, rect.maxY)) {
      hits.push({ x: rect.maxX, y: yAtMaxX });
    }
  }

  if (Math.abs(dy) > 1e-12) {
    const tMinY = (rect.minY - a.y) / dy;
    const xAtMinY = a.x + tMinY * dx;
    if (inside(xAtMinY, rect.minX, rect.maxX)) {
      hits.push({ x: xAtMinY, y: rect.minY });
    }

    const tMaxY = (rect.maxY - a.y) / dy;
    const xAtMaxY = a.x + tMaxY * dx;
    if (inside(xAtMaxY, rect.minX, rect.maxX)) {
      hits.push({ x: xAtMaxY, y: rect.maxY });
    }
  }

  const uniqueHits = dedupe(hits);
  if (uniqueHits.length < 2) {
    return null;
  }

  let p0 = uniqueHits[0];
  let p1 = uniqueHits[1];
  let best = Math.hypot(p0.x - p1.x, p0.y - p1.y);

  for (let i = 0; i < uniqueHits.length; i += 1) {
    for (let j = i + 1; j < uniqueHits.length; j += 1) {
      const d = Math.hypot(uniqueHits[i].x - uniqueHits[j].x, uniqueHits[i].y - uniqueHits[j].y);
      if (d > best) {
        best = d;
        p0 = uniqueHits[i];
        p1 = uniqueHits[j];
      }
    }
  }

  return [p0, p1];
}
