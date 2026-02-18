import type { Metric } from './types';
import { basicMetrics } from './basic';
import { experimentalMetrics } from './experimental';

export const metricsCatalog: Metric[] = [...basicMetrics, ...experimentalMetrics];

export const metricsById = new Map(metricsCatalog.map((metric) => [metric.id, metric]));

export function getMetricById(metricId: string): Metric {
  const metric = metricsById.get(metricId);
  if (!metric) {
    throw new Error(`Métrica no encontrada: ${metricId}`);
  }
  return metric;
}
