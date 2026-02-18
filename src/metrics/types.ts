import type { MetricContext, Vec2 } from '../types';

export interface Metric {
  id: string;
  name: string;
  formulaText: string;
  distance(a: Vec2, b: Vec2, ctx: MetricContext): number;
  isValidPoint?(p: Vec2, ctx: MetricContext): boolean;
  path?(a: Vec2, b: Vec2, ctx: MetricContext): Vec2[];
  notes?: string;
  experimental?: boolean;
}
