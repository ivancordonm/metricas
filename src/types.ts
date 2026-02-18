export interface Vec2 {
  x: number;
  y: number;
}

export interface SegmentEntity {
  id: string;
  a: Vec2;
  b: Vec2;
}

export interface LineEntity {
  id: string;
  a: Vec2;
  b: Vec2;
}

export interface BallEntity {
  id: string;
  center: Vec2;
  radius: number;
  quality: number;
}

export interface PreviewBall {
  center: Vec2;
  radius: number;
}

export interface PreviewSegment {
  a: Vec2;
  b: Vec2;
}

export interface PreviewLine {
  a: Vec2;
  b: Vec2;
}

export interface WorldBounds {
  xMax: number;
  yMax: number;
}

export interface ViewportState {
  pan: Vec2;
  zoom: number;
}

export interface MetricContext {
  worldBounds: WorldBounds;
}

export enum ToolMode {
  BallFree = 'bola-radio-libre',
  BallFixed = 'bola-radio-prefijado',
  Segment = 'segmento',
  Line = 'linea'
}

export interface AppState {
  segments: SegmentEntity[];
  lines: LineEntity[];
  balls: BallEntity[];
  activeA: Vec2 | null;
  activeB: Vec2 | null;
  metricId: string;
  worldBounds: WorldBounds;
  viewport: ViewportState;
  ballRadius: number;
  ballQuality: number;
  toolMode: ToolMode;
  showGrid: boolean;
  hoverWorld: Vec2 | null;
  infoMessage: string;
  idCounter: number;
  isDragging: boolean;
  previewBall: PreviewBall | null;
  previewSegment: PreviewSegment | null;
  previewLine: PreviewLine | null;
}

export interface SceneFile {
  version: number;
  savedAt: string;
  state: Omit<AppState, 'hoverWorld' | 'isDragging' | 'previewBall' | 'previewSegment' | 'previewLine' | 'infoMessage'>;
}

export function cloneState<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function formatNumber(value: number, digits = 3): string {
  if (!Number.isFinite(value)) {
    return '∞';
  }
  return value.toFixed(digits);
}

export function vecEquals(a: Vec2, b: Vec2, eps = 1e-9): boolean {
  return Math.abs(a.x - b.x) <= eps && Math.abs(a.y - b.y) <= eps;
}
