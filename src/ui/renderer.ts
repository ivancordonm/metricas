import { sampleMetricBallBoundary } from '../geometry/ball';
import { clipInfiniteLineToRect } from '../geometry/line';
import type { Metric } from '../metrics/types';
import type { AppState, Vec2 } from '../types';
import { metricContext } from './state';

interface CachedBall {
  points: Vec2[];
  unbounded: boolean;
  warnings: string[];
}

function gridStepForZoom(zoom: number): number {
  const targetWorld = 70 / zoom;
  const base = Math.pow(10, Math.floor(Math.log10(targetWorld)));
  const multiples = [1, 2, 5, 10];

  for (const m of multiples) {
    const step = base * m;
    if (step >= targetWorld) {
      return step;
    }
  }
  return base * 10;
}

export class Renderer {
  private readonly ctx: CanvasRenderingContext2D;

  private dirty = true;

  private readonly ballCache = new Map<string, CachedBall>();

  private latestBallWarnings: string[] = [];

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly getState: () => AppState,
    private readonly getMetric: () => Metric
  ) {
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('No fue posible obtener el contexto 2D del canvas.');
    }
    this.ctx = ctx;
  }

  start(): void {
    const loop = () => {
      const resized = this.resizeCanvasIfNeeded();
      if (resized || this.dirty) {
        this.draw();
        this.dirty = false;
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  markDirty(): void {
    this.dirty = true;
  }

  clearCaches(): void {
    this.ballCache.clear();
    this.markDirty();
  }

  worldToScreen(world: Vec2): Vec2 {
    const state = this.getState();
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    return {
      x: (world.x - state.viewport.pan.x) * state.viewport.zoom + width / 2,
      y: height / 2 - (world.y - state.viewport.pan.y) * state.viewport.zoom
    };
  }

  screenToWorld(screen: Vec2): Vec2 {
    const state = this.getState();
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    return {
      x: state.viewport.pan.x + (screen.x - width / 2) / state.viewport.zoom,
      y: state.viewport.pan.y + (height / 2 - screen.y) / state.viewport.zoom
    };
  }

  visibleWorldRect(): { minX: number; maxX: number; minY: number; maxY: number } {
    const state = this.getState();
    const halfW = this.canvas.clientWidth / (2 * state.viewport.zoom);
    const halfH = this.canvas.clientHeight / (2 * state.viewport.zoom);
    return {
      minX: state.viewport.pan.x - halfW,
      maxX: state.viewport.pan.x + halfW,
      minY: state.viewport.pan.y - halfH,
      maxY: state.viewport.pan.y + halfH
    };
  }

  getLatestBallWarnings(): string[] {
    return this.latestBallWarnings;
  }

  private resizeCanvasIfNeeded(): boolean {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.max(1, Math.round(this.canvas.clientWidth * ratio));
    const height = Math.max(1, Math.round(this.canvas.clientHeight * ratio));

    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
      return true;
    }

    return false;
  }

  private draw(): void {
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    const ratio = window.devicePixelRatio || 1;
    const state = this.getState();

    this.latestBallWarnings = [];

    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.ctx.clearRect(0, 0, width, height);
    this.ctx.fillStyle = '#f8f8f8';
    this.ctx.fillRect(0, 0, width, height);

    if (state.showGrid) {
      this.drawGrid();
    }

    this.drawAxes();
    this.drawBalls();
    this.drawSegments();
    this.drawLines();
    this.drawPreviews();
    this.drawActivePoints();
  }

  private drawGrid(): void {
    const state = this.getState();
    const rect = this.visibleWorldRect();
    const step = gridStepForZoom(state.viewport.zoom);

    this.ctx.strokeStyle = '#e4e6eb';
    this.ctx.lineWidth = 1;

    const xStart = Math.floor(rect.minX / step) * step;
    const yStart = Math.floor(rect.minY / step) * step;

    this.ctx.beginPath();

    for (let x = xStart; x <= rect.maxX + step; x += step) {
      const p0 = this.worldToScreen({ x, y: rect.minY });
      const p1 = this.worldToScreen({ x, y: rect.maxY });
      this.ctx.moveTo(p0.x, p0.y);
      this.ctx.lineTo(p1.x, p1.y);
    }

    for (let y = yStart; y <= rect.maxY + step; y += step) {
      const p0 = this.worldToScreen({ x: rect.minX, y });
      const p1 = this.worldToScreen({ x: rect.maxX, y });
      this.ctx.moveTo(p0.x, p0.y);
      this.ctx.lineTo(p1.x, p1.y);
    }

    this.ctx.stroke();
  }

  private drawAxes(): void {
    const rect = this.visibleWorldRect();
    const origin = this.worldToScreen({ x: 0, y: 0 });

    this.ctx.strokeStyle = '#8f96a3';
    this.ctx.lineWidth = 1.25;

    this.ctx.beginPath();

    const x0 = this.worldToScreen({ x: rect.minX, y: 0 });
    const x1 = this.worldToScreen({ x: rect.maxX, y: 0 });
    this.ctx.moveTo(x0.x, x0.y);
    this.ctx.lineTo(x1.x, x1.y);

    const y0 = this.worldToScreen({ x: 0, y: rect.minY });
    const y1 = this.worldToScreen({ x: 0, y: rect.maxY });
    this.ctx.moveTo(y0.x, y0.y);
    this.ctx.lineTo(y1.x, y1.y);

    this.ctx.stroke();

    this.ctx.fillStyle = '#556070';
    this.ctx.beginPath();
    this.ctx.arc(origin.x, origin.y, 3, 0, Math.PI * 2);
    this.ctx.fill();
  }

  private drawSegments(): void {
    const state = this.getState();
    const metric = this.getMetric();

    this.ctx.strokeStyle = '#2f9e44';
    this.ctx.lineWidth = 2;

    for (const segment of state.segments) {
      this.drawSegmentLine(segment.a, segment.b);

      if (metric.id === 'tierra-mar') {
        const path = metric.path?.(segment.a, segment.b, metricContext(state));
        if (path && path.length >= 3) {
          this.drawPolyline(path, '#ff922b', [6, 4], 2);
        }
      }
    }
  }

  private drawLines(): void {
    const state = this.getState();
    const rect = this.visibleWorldRect();

    this.ctx.strokeStyle = '#c92a2a';
    this.ctx.lineWidth = 1.8;

    for (const line of state.lines) {
      const clipped = clipInfiniteLineToRect(line.a, line.b, rect);
      if (!clipped) {
        continue;
      }
      const p0 = this.worldToScreen(clipped[0]);
      const p1 = this.worldToScreen(clipped[1]);
      this.ctx.beginPath();
      this.ctx.moveTo(p0.x, p0.y);
      this.ctx.lineTo(p1.x, p1.y);
      this.ctx.stroke();
    }
  }

  private drawBalls(): void {
    const state = this.getState();
    const metric = this.getMetric();

    for (const ball of state.balls) {
      const key = `${metric.id}|${ball.center.x.toFixed(5)}|${ball.center.y.toFixed(5)}|${ball.radius.toFixed(5)}|${ball.quality}|${state.worldBounds.xMax}|${state.worldBounds.yMax}`;
      let cached = this.ballCache.get(key);
      if (!cached) {
        const sample = sampleMetricBallBoundary(metric, ball.center, ball.radius, ball.quality, metricContext(state));
        cached = { points: sample.points, unbounded: sample.unbounded, warnings: sample.warnings };
        this.ballCache.set(key, cached);
      }
      this.drawBallFromSample(ball.center, cached);
    }
  }

  private drawPreviews(): void {
    const state = this.getState();
    const metric = this.getMetric();

    if (state.previewBall) {
      const sample = sampleMetricBallBoundary(metric, state.previewBall.center, state.previewBall.radius, state.ballQuality, metricContext(state));
      this.drawBallFromSample(state.previewBall.center, { points: sample.points, unbounded: sample.unbounded, warnings: sample.warnings }, true);
    }

    if (state.previewSegment) {
      this.drawSegmentLine(state.previewSegment.a, state.previewSegment.b, '#1f7a33', [5, 3]);

      if (metric.id === 'tierra-mar') {
        const path = metric.path?.(state.previewSegment.a, state.previewSegment.b, metricContext(state));
        if (path && path.length >= 3) {
          this.drawPolyline(path, '#ff6b35', [4, 3], 2);
        }
      }
    }

    if (state.previewLine) {
      const rect = this.visibleWorldRect();
      const clipped = clipInfiniteLineToRect(state.previewLine.a, state.previewLine.b, rect);
      if (clipped) {
        const p0 = this.worldToScreen(clipped[0]);
        const p1 = this.worldToScreen(clipped[1]);
        this.ctx.save();
        this.ctx.setLineDash([6, 4]);
        this.ctx.strokeStyle = '#c92a2a';
        this.ctx.lineWidth = 1.8;
        this.ctx.beginPath();
        this.ctx.moveTo(p0.x, p0.y);
        this.ctx.lineTo(p1.x, p1.y);
        this.ctx.stroke();
        this.ctx.restore();
      }
    }
  }

  private drawSegmentLine(a: Vec2, b: Vec2, color = '#2f9e44', dash: number[] = []): void {
    const pa = this.worldToScreen(a);
    const pb = this.worldToScreen(b);

    this.ctx.save();
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = 2;
    this.ctx.setLineDash(dash);
    this.ctx.beginPath();
    this.ctx.moveTo(pa.x, pa.y);
    this.ctx.lineTo(pb.x, pb.y);
    this.ctx.stroke();
    this.ctx.restore();
  }

  private drawPolyline(points: Vec2[], color: string, dash: number[] = [], lineWidth = 2): void {
    if (points.length < 2) {
      return;
    }

    this.ctx.save();
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = lineWidth;
    this.ctx.setLineDash(dash);
    this.ctx.beginPath();
    const first = this.worldToScreen(points[0]);
    this.ctx.moveTo(first.x, first.y);
    for (let i = 1; i < points.length; i += 1) {
      const p = this.worldToScreen(points[i]);
      this.ctx.lineTo(p.x, p.y);
    }
    this.ctx.stroke();
    this.ctx.restore();
  }

  private drawBallFromSample(center: Vec2, sample: CachedBall, preview = false): void {
    if (sample.warnings.length > 0) {
      this.latestBallWarnings.push(...sample.warnings);
    }

    this.ctx.fillStyle = preview ? 'rgba(80, 130, 255, 0.12)' : 'rgba(30, 144, 255, 0.16)';
    this.ctx.strokeStyle = preview ? 'rgba(80, 130, 255, 0.95)' : 'rgba(30, 144, 255, 0.9)';
    this.ctx.lineWidth = 1.8;

    if (sample.unbounded) {
      this.ctx.fillRect(0, 0, this.canvas.clientWidth, this.canvas.clientHeight);
      this.ctx.strokeRect(1, 1, this.canvas.clientWidth - 2, this.canvas.clientHeight - 2);
      return;
    }

    if (sample.points.length < 3) {
      const p = this.worldToScreen(center);
      this.ctx.beginPath();
      this.ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      this.ctx.fill();
      return;
    }

    this.ctx.beginPath();
    const first = this.worldToScreen(sample.points[0]);
    this.ctx.moveTo(first.x, first.y);
    for (let i = 1; i < sample.points.length; i += 1) {
      const p = this.worldToScreen(sample.points[i]);
      this.ctx.lineTo(p.x, p.y);
    }
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.stroke();
  }

  private drawActivePoints(): void {
    const state = this.getState();

    if (state.activeA) {
      const p = this.worldToScreen(state.activeA);
      this.ctx.fillStyle = '#f59f00';
      this.ctx.beginPath();
      this.ctx.arc(p.x, p.y, 5.5, 0, Math.PI * 2);
      this.ctx.fill();
    }

    if (state.activeB) {
      const p = this.worldToScreen(state.activeB);
      this.ctx.fillStyle = '#1c7ed6';
      this.ctx.beginPath();
      this.ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
      this.ctx.fill();
    }
  }
}
