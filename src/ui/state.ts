import type { AppState, MetricContext, SceneFile, Vec2 } from '../types';
import { ToolMode, cloneState } from '../types';
import type { Metric } from '../metrics/types';

export function createInitialState(): AppState {
  return {
    segments: [],
    lines: [],
    balls: [],
    activeA: null,
    activeB: null,
    metricId: 'euclidea',
    worldBounds: { xMax: 10, yMax: 10 },
    viewport: {
      pan: { x: 0, y: 0 },
      zoom: 42
    },
    ballRadius: 1,
    ballQuality: 128,
    toolMode: ToolMode.BallFree,
    showGrid: true,
    hoverWorld: null,
    infoMessage: 'Listo.',
    idCounter: 1,
    isDragging: false,
    previewBall: null,
    previewSegment: null,
    previewLine: null
  };
}

export function makeId(state: AppState, prefix: string): string {
  const id = `${prefix}-${state.idCounter}`;
  state.idCounter += 1;
  return id;
}

export function ensureStateConsistency(state: AppState): void {
  state.worldBounds.xMax = Math.max(0.5, state.worldBounds.xMax);
  state.worldBounds.yMax = Math.max(0.5, state.worldBounds.yMax);
  state.viewport.zoom = Math.max(8, Math.min(450, state.viewport.zoom));
  state.ballRadius = Math.max(0, state.ballRadius);
  state.ballQuality = Math.max(32, Math.min(512, state.ballQuality));

  if (state.activeA && !insideBounds(state, state.activeA)) {
    state.activeA = null;
  }
  if (state.activeB && !insideBounds(state, state.activeB)) {
    state.activeB = null;
  }

  state.segments = state.segments.filter((segment) => insideBounds(state, segment.a) && insideBounds(state, segment.b));
  state.lines = state.lines.filter((line) => insideBounds(state, line.a) && insideBounds(state, line.b));
  state.balls = state.balls.filter((ball) => insideBounds(state, ball.center));

  if (state.previewBall && !insideBounds(state, state.previewBall.center)) {
    state.previewBall = null;
  }

  if (state.previewSegment && (!insideBounds(state, state.previewSegment.a) || !insideBounds(state, state.previewSegment.b))) {
    state.previewSegment = null;
  }

  if (state.previewLine && (!insideBounds(state, state.previewLine.a) || !insideBounds(state, state.previewLine.b))) {
    state.previewLine = null;
  }
}

export function metricContext(state: AppState): MetricContext {
  return { worldBounds: state.worldBounds };
}

export function computeDistance(state: AppState, metric: Metric): number | null {
  if (!state.activeA || !state.activeB) {
    return null;
  }
  return metric.distance(state.activeA, state.activeB, metricContext(state));
}

export function exportScene(state: AppState): SceneFile {
  const snapshot = cloneState(state);
  const {
    hoverWorld: _hoverWorld,
    isDragging: _isDragging,
    previewBall: _previewBall,
    previewSegment: _previewSegment,
    previewLine: _previewLine,
    infoMessage: _infoMessage,
    ...serializable
  } = snapshot;

  return {
    version: 1,
    savedAt: new Date().toISOString(),
    state: serializable
  };
}

export function importScene(scene: SceneFile): AppState {
  if (scene.version !== 1 || !scene.state) {
    throw new Error('Formato de escena no soportado.');
  }

  const loaded = createInitialState();
  Object.assign(loaded, cloneState(scene.state));
  loaded.hoverWorld = null;
  loaded.isDragging = false;
  loaded.previewBall = null;
  loaded.previewSegment = null;
  loaded.previewLine = null;
  loaded.infoMessage = 'Escena cargada correctamente.';
  ensureStateConsistency(loaded);
  return loaded;
}

export function insideBounds(state: AppState, p: Vec2): boolean {
  return Math.abs(p.x) <= state.worldBounds.xMax && Math.abs(p.y) <= state.worldBounds.yMax;
}

export function keepPointInsideDomain(point: Vec2, metric: Metric, state: AppState): boolean {
  return metric.isValidPoint ? metric.isValidPoint(point, metricContext(state)) : true;
}
