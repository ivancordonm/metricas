import { getMetricById, metricsCatalog } from '../metrics';
import type { Metric } from '../metrics/types';
import { ToolMode, clamp, cloneState, formatNumber, type AppState, type SceneFile, type Vec2 } from '../types';
import { HistoryManager } from './history';
import { Renderer } from './renderer';
import {
  computeDistance,
  createInitialState,
  ensureStateConsistency,
  exportScene,
  importScene,
  insideBounds,
  keepPointInsideDomain,
  makeId,
  metricContext
} from './state';
import { buildExample } from './examples';
import type { UIRefs } from './dom';

const toolLabels: Record<ToolMode, string> = {
  [ToolMode.BallFree]: 'Bola (radio libre)',
  [ToolMode.BallFixed]: 'Bola (radio prefijado)',
  [ToolMode.Segment]: 'Segmento',
  [ToolMode.Line]: 'Línea'
};

export class AppController {
  private state: AppState = createInitialState();

  private readonly history = new HistoryManager();

  private readonly renderer: Renderer;

  private spacePressed = false;

  private isPanning = false;

  private panStartScreen: Vec2 = { x: 0, y: 0 };

  private panStartWorld: Vec2 = { x: 0, y: 0 };

  private dragStartSnapshot: AppState | null = null;

  constructor(private readonly refs: UIRefs) {
    this.renderer = new Renderer(refs.canvas, () => this.state, () => this.metric);
    this.populatePreferenceMenu();
    this.populateMetricMenu();
    this.bindEvents();
    this.renderer.start();
    this.refreshUI();
  }

  private get metric(): Metric {
    return getMetricById(this.state.metricId);
  }

  private bindEvents(): void {
    this.refs.preferenceButton.addEventListener('click', (event) => {
      event.stopPropagation();
      this.refs.preferenceDropdown.classList.toggle('hidden');
      this.refs.metricDropdown.classList.add('hidden');
    });

    this.refs.metricButton.addEventListener('click', (event) => {
      event.stopPropagation();
      this.refs.metricDropdown.classList.toggle('hidden');
      this.refs.preferenceDropdown.classList.add('hidden');
    });

    document.addEventListener('click', (event) => {
      const target = event.target as HTMLElement;
      if (!target.closest('.menu-wrapper')) {
        this.refs.preferenceDropdown.classList.add('hidden');
        this.refs.metricDropdown.classList.add('hidden');
      }
    });

    this.refs.radiusInput.addEventListener('input', () => {
      const value = Number(this.refs.radiusInput.value);
      if (Number.isNaN(value)) {
        return;
      }
      this.state.ballRadius = Math.max(0, value);
      this.renderer.clearCaches();
      this.refreshUI();
    });

    this.refs.qualitySelect.addEventListener('change', () => {
      const quality = Number(this.refs.qualitySelect.value);
      if (![64, 128, 256].includes(quality)) {
        return;
      }
      this.state.ballQuality = quality;
      this.renderer.clearCaches();
      this.refreshUI();
    });

    this.refs.gridCheckbox.addEventListener('change', () => {
      this.state.showGrid = this.refs.gridCheckbox.checked;
      this.renderer.markDirty();
    });

    this.refs.xMaxInput.addEventListener('change', () => this.handleBoundsChange());
    this.refs.yMaxInput.addEventListener('change', () => this.handleBoundsChange());

    this.refs.clearButton.addEventListener('click', () => {
      this.commit((draft) => {
        draft.segments = [];
        draft.lines = [];
        draft.balls = [];
        draft.activeA = null;
        draft.activeB = null;
        draft.previewBall = null;
        draft.previewSegment = null;
        draft.previewLine = null;
        draft.isDragging = false;
      }, 'Escena limpiada.');
    });

    this.refs.saveButton.addEventListener('click', () => this.downloadScene());
    this.refs.loadInput.addEventListener('change', () => this.uploadScene());

    this.refs.exampleButton.addEventListener('click', () => {
      const example = buildExample(this.refs.exampleSelect.value);
      this.history.record(this.snapshotForHistory());
      this.state = example;
      this.renderer.clearCaches();
      this.refreshPreferenceMenu();
      this.refreshMetricMenu();
      this.refreshUI();
    });

    this.refs.undoButton.addEventListener('click', () => this.undo());
    this.refs.redoButton.addEventListener('click', () => this.redo());

    this.refs.canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    this.refs.canvas.addEventListener('mousedown', (event) => this.handleCanvasMouseDown(event));
    this.refs.canvas.addEventListener('mousemove', (event) => this.handleCanvasMouseMove(event));
    window.addEventListener('mouseup', (event) => this.handleCanvasMouseUp(event));

    this.refs.canvas.addEventListener('mouseleave', () => {
      this.state.hoverWorld = null;
      this.refreshUI();
    });

    this.refs.canvas.addEventListener(
      'wheel',
      (event) => {
        event.preventDefault();
        const screen = this.eventToCanvasPoint(event);
        const before = this.renderer.screenToWorld(screen);
        const zoomFactor = Math.exp(-event.deltaY * 0.0012);

        this.state.viewport.zoom = clamp(this.state.viewport.zoom * zoomFactor, 8, 450);

        const after = this.renderer.screenToWorld(screen);
        this.state.viewport.pan.x += before.x - after.x;
        this.state.viewport.pan.y += before.y - after.y;

        this.renderer.markDirty();
        this.refreshUI();
      },
      { passive: false }
    );

    window.addEventListener('keydown', (event) => this.handleKeyDown(event));
    window.addEventListener('keyup', (event) => {
      if (event.code === 'Space') {
        this.spacePressed = false;
      }
    });
  }

  private populatePreferenceMenu(): void {
    this.refs.preferenceDropdown.innerHTML = '';

    const options: Array<{ mode: ToolMode; label: string }> = [
      { mode: ToolMode.BallFree, label: 'Bola (radio libre)' },
      { mode: ToolMode.BallFixed, label: 'Bola (radio prefijado)' },
      { mode: ToolMode.Segment, label: 'Segmento' },
      { mode: ToolMode.Line, label: 'Línea' }
    ];

    for (const option of options) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'menu-option';
      button.dataset.mode = option.mode;
      button.textContent = option.label;
      button.addEventListener('click', () => {
        this.state.toolMode = option.mode;
        this.state.infoMessage = `Herramienta activa: ${option.label}.`;
        this.refs.preferenceDropdown.classList.add('hidden');
        this.refreshPreferenceMenu();
        this.renderer.markDirty();
        this.refreshUI();
      });
      this.refs.preferenceDropdown.appendChild(button);
    }

    this.refreshPreferenceMenu();
  }

  private refreshPreferenceMenu(): void {
    const options = this.refs.preferenceDropdown.querySelectorAll<HTMLButtonElement>('.menu-option');
    options.forEach((option) => {
      const selected = option.dataset.mode === this.state.toolMode;
      option.classList.toggle('active', selected);
      const mode = option.dataset.mode as ToolMode;
      option.textContent = `${selected ? '✓ ' : ''}${toolLabels[mode] ?? mode}`;
    });
  }

  private populateMetricMenu(): void {
    this.refs.metricDropdown.innerHTML = '';

    for (const metric of metricsCatalog) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'menu-option';
      button.dataset.metricId = metric.id;
      button.textContent = metric.name;
      button.addEventListener('click', () => {
        this.state.metricId = metric.id;
        this.state.infoMessage = `Métrica activa: ${metric.name}.`;
        this.refs.metricDropdown.classList.add('hidden');
        this.renderer.clearCaches();
        this.refreshMetricMenu();
        this.refreshUI();
      });
      this.refs.metricDropdown.appendChild(button);
    }

    this.refreshMetricMenu();
  }

  private refreshMetricMenu(): void {
    const options = this.refs.metricDropdown.querySelectorAll<HTMLButtonElement>('.menu-option');
    options.forEach((option) => {
      const selected = option.dataset.metricId === this.state.metricId;
      option.classList.toggle('active', selected);
      const name = metricsCatalog.find((metric) => metric.id === option.dataset.metricId)?.name ?? '';
      option.textContent = `${selected ? '✓ ' : ''}${name}`;
    });
  }

  private handleBoundsChange(): void {
    const xMax = Math.max(0.5, Number(this.refs.xMaxInput.value));
    const yMax = Math.max(0.5, Number(this.refs.yMaxInput.value));
    if (Number.isNaN(xMax) || Number.isNaN(yMax)) {
      return;
    }

    this.commit((draft) => {
      draft.worldBounds.xMax = xMax;
      draft.worldBounds.yMax = yMax;
      ensureStateConsistency(draft);
    }, 'Límites del plano actualizados.');
  }

  private eventToCanvasPoint(event: MouseEvent | WheelEvent): Vec2 {
    const rect = this.refs.canvas.getBoundingClientRect();
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top
    };
  }

  private clampWorldToBounds(world: Vec2): Vec2 {
    return {
      x: clamp(world.x, -this.state.worldBounds.xMax, this.state.worldBounds.xMax),
      y: clamp(world.y, -this.state.worldBounds.yMax, this.state.worldBounds.yMax)
    };
  }

  private validatePoint(world: Vec2): string | null {
    if (!insideBounds(this.state, world)) {
      return 'El punto está fuera de los límites del plano.';
    }

    if (!keepPointInsideDomain(world, this.metric, this.state)) {
      return 'El punto no pertenece al dominio de la métrica actual.';
    }

    return null;
  }

  private handleCanvasMouseDown(event: MouseEvent): void {
    const screen = this.eventToCanvasPoint(event);
    const world = this.clampWorldToBounds(this.renderer.screenToWorld(screen));

    if (event.button === 2 || (event.button === 0 && this.spacePressed)) {
      this.isPanning = true;
      this.panStartScreen = screen;
      this.panStartWorld = cloneState(this.state.viewport.pan);
      return;
    }

    if (event.button !== 0) {
      return;
    }

    const validationError = this.validatePoint(world);
    if (validationError) {
      this.state.infoMessage = validationError;
      this.refreshUI();
      return;
    }

    if (this.state.toolMode === ToolMode.BallFixed) {
      this.commit((draft) => {
        draft.activeA = world;
        draft.activeB = null;
        draft.balls.push({
          id: makeId(draft, 'ball'),
          center: world,
          radius: draft.ballRadius,
          quality: draft.ballQuality
        });
      }, 'Bola (radio prefijado) creada.');
      return;
    }

    this.dragStartSnapshot = this.snapshotForHistory();
    this.state.isDragging = true;
    this.state.activeA = world;
    this.state.activeB = world;

    if (this.state.toolMode === ToolMode.BallFree) {
      this.state.previewBall = { center: world, radius: 0 };
      this.state.previewSegment = null;
      this.state.previewLine = null;
      this.state.infoMessage = 'Arrastra para definir el radio libre de la bola.';
    } else if (this.state.toolMode === ToolMode.Segment) {
      this.state.previewSegment = { a: world, b: world };
      this.state.previewBall = null;
      this.state.previewLine = null;
      this.state.infoMessage = 'Arrastra para definir el segundo punto del segmento.';
    } else {
      this.state.previewLine = { a: world, b: world };
      this.state.previewBall = null;
      this.state.previewSegment = null;
      this.state.infoMessage = 'Arrastra para definir la línea con dos puntos.';
    }

    this.renderer.markDirty();
    this.refreshUI();
  }

  private handleCanvasMouseMove(event: MouseEvent): void {
    const screen = this.eventToCanvasPoint(event);
    const world = this.clampWorldToBounds(this.renderer.screenToWorld(screen));
    this.state.hoverWorld = world;

    if (this.isPanning) {
      const dx = screen.x - this.panStartScreen.x;
      const dy = screen.y - this.panStartScreen.y;
      this.state.viewport.pan.x = this.panStartWorld.x - dx / this.state.viewport.zoom;
      this.state.viewport.pan.y = this.panStartWorld.y + dy / this.state.viewport.zoom;
      this.renderer.markDirty();
      this.refreshUI();
      return;
    }

    if (!this.state.isDragging || !this.state.activeA) {
      this.refreshUI();
      return;
    }

    if (!keepPointInsideDomain(world, this.metric, this.state)) {
      this.state.infoMessage = 'El punto arrastrado salió del dominio de la métrica; preview recortado.';
      this.renderer.markDirty();
      this.refreshUI();
      return;
    }

    this.state.activeB = world;

    if (this.state.toolMode === ToolMode.BallFree && this.state.previewBall) {
      try {
        const radius = Math.max(0, this.metric.distance(this.state.activeA, world, metricContext(this.state)));
        this.state.previewBall.radius = radius;
      } catch (error) {
        this.state.infoMessage = `No se pudo evaluar el radio: ${(error as Error).message}`;
      }
    }

    if (this.state.toolMode === ToolMode.Segment && this.state.previewSegment) {
      this.state.previewSegment.b = world;
    }

    if (this.state.toolMode === ToolMode.Line && this.state.previewLine) {
      this.state.previewLine.b = world;
    }

    this.renderer.markDirty();
    this.refreshUI();
  }

  private handleCanvasMouseUp(event: MouseEvent): void {
    if (event.button === 2 || (event.button === 0 && this.isPanning)) {
      this.isPanning = false;
      return;
    }

    if (event.button !== 0 || !this.state.isDragging) {
      return;
    }

    const activeA = this.state.activeA;
    const activeB = this.state.activeB;

    if (!activeA) {
      this.resetDragState();
      return;
    }

    if (this.dragStartSnapshot) {
      this.history.record(this.dragStartSnapshot);
    }

    const draft = cloneState(this.state);

    if (draft.toolMode === ToolMode.BallFree && draft.previewBall) {
      draft.balls.push({
        id: makeId(draft, 'ball'),
        center: draft.previewBall.center,
        radius: draft.previewBall.radius,
        quality: draft.ballQuality
      });
      draft.ballRadius = draft.previewBall.radius;
      draft.infoMessage = `Bola libre creada (r=${formatNumber(draft.previewBall.radius)}).`;
    }

    if (draft.toolMode === ToolMode.Segment && draft.previewSegment && activeB) {
      draft.segments.push({ id: makeId(draft, 'seg'), a: draft.previewSegment.a, b: draft.previewSegment.b });
      draft.infoMessage = 'Segmento creado.';
    }

    if (draft.toolMode === ToolMode.Line && draft.previewLine && activeB) {
      draft.lines.push({ id: makeId(draft, 'lin'), a: draft.previewLine.a, b: draft.previewLine.b });
      draft.infoMessage = 'Línea creada.';
    }

    draft.activeA = activeA;
    draft.activeB = activeB;
    draft.isDragging = false;
    draft.previewBall = null;
    draft.previewSegment = null;
    draft.previewLine = null;

    ensureStateConsistency(draft);
    this.state = draft;
    this.dragStartSnapshot = null;

    this.renderer.clearCaches();
    this.refreshUI();
  }

  private resetDragState(): void {
    this.state.isDragging = false;
    this.state.previewBall = null;
    this.state.previewSegment = null;
    this.state.previewLine = null;
    this.dragStartSnapshot = null;
  }

  private downloadScene(): void {
    const scene = exportScene(this.state);
    const blob = new Blob([JSON.stringify(scene, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'escena-metricas.json';
    anchor.click();
    URL.revokeObjectURL(url);

    this.state.infoMessage = 'Escena guardada en JSON.';
    this.refreshUI();
  }

  private uploadScene(): void {
    const files = this.refs.loadInput.files;
    const file = files && files.length > 0 ? files[0] : null;
    if (!file) {
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result ?? '');
        const parsed = JSON.parse(text) as SceneFile;
        this.history.record(this.snapshotForHistory());
        this.state = importScene(parsed);
        this.renderer.clearCaches();
        this.refreshPreferenceMenu();
        this.refreshMetricMenu();
      } catch (error) {
        this.state.infoMessage = `Error al cargar JSON: ${(error as Error).message}`;
      }
      this.refs.loadInput.value = '';
      this.refreshUI();
    };
    reader.readAsText(file);
  }

  private handleKeyDown(event: KeyboardEvent): void {
    if (event.code === 'Space') {
      this.spacePressed = true;
      return;
    }

    const isCtrl = event.ctrlKey || event.metaKey;
    if (isCtrl && event.key.toLowerCase() === 'z' && !event.shiftKey) {
      event.preventDefault();
      this.undo();
      return;
    }

    if ((isCtrl && event.key.toLowerCase() === 'y') || (isCtrl && event.shiftKey && event.key.toLowerCase() === 'z')) {
      event.preventDefault();
      this.redo();
      return;
    }

    if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      this.deleteLastByMode();
    }
  }

  private deleteLastByMode(): void {
    this.commit((draft) => {
      if (draft.toolMode === ToolMode.BallFree || draft.toolMode === ToolMode.BallFixed) {
        draft.balls.pop();
      } else if (draft.toolMode === ToolMode.Segment) {
        draft.segments.pop();
      } else {
        draft.lines.pop();
      }
    }, 'Último elemento eliminado para la herramienta activa.');
  }

  private undo(): void {
    const prev = this.history.undo(this.snapshotForHistory());
    if (!prev) {
      return;
    }
    this.state = prev;
    this.resetDragState();
    ensureStateConsistency(this.state);
    this.renderer.clearCaches();
    this.refreshPreferenceMenu();
    this.refreshMetricMenu();
    this.refreshUI();
  }

  private redo(): void {
    const next = this.history.redo(this.snapshotForHistory());
    if (!next) {
      return;
    }
    this.state = next;
    this.resetDragState();
    ensureStateConsistency(this.state);
    this.renderer.clearCaches();
    this.refreshPreferenceMenu();
    this.refreshMetricMenu();
    this.refreshUI();
  }

  private snapshotForHistory(): AppState {
    const snapshot = cloneState(this.state);
    snapshot.hoverWorld = null;
    snapshot.isDragging = false;
    snapshot.previewBall = null;
    snapshot.previewSegment = null;
    snapshot.previewLine = null;
    return snapshot;
  }

  private commit(mutator: (draft: AppState) => void, message?: string): void {
    this.history.record(this.snapshotForHistory());
    const draft = this.snapshotForHistory();
    mutator(draft);
    ensureStateConsistency(draft);
    if (message) {
      draft.infoMessage = message;
    }
    this.state = draft;
    this.renderer.clearCaches();
    this.refreshUI();
  }

  private refreshUI(): void {
    const hover = this.state.hoverWorld;

    this.refs.xInput.value = hover ? hover.x.toFixed(3) : '';
    this.refs.yInput.value = hover ? hover.y.toFixed(3) : '';

    let distanceText = '';
    try {
      const value = computeDistance(this.state, this.metric);
      distanceText = value == null ? '' : formatNumber(value);
    } catch (error) {
      distanceText = `Error: ${(error as Error).message}`;
    }
    this.refs.distanceInput.value = distanceText;

    this.refs.radiusInput.value = this.state.ballRadius.toFixed(3);
    this.refs.radiusInput.disabled = this.state.toolMode !== ToolMode.BallFixed;
    this.refs.qualitySelect.value = String(this.state.ballQuality);
    this.refs.xMaxInput.value = String(this.state.worldBounds.xMax);
    this.refs.yMaxInput.value = String(this.state.worldBounds.yMax);
    this.refs.gridCheckbox.checked = this.state.showGrid;

    const warnings = this.renderer.getLatestBallWarnings();
    const warningText = warnings.length > 0 ? `\nAdvertencias:\n- ${warnings.join('\n- ')}` : '';

    const activeAText = this.state.activeA ? `(${this.state.activeA.x.toFixed(3)}, ${this.state.activeA.y.toFixed(3)})` : '-';
    const activeBText = this.state.activeB ? `(${this.state.activeB.x.toFixed(3)}, ${this.state.activeB.y.toFixed(3)})` : '-';

    this.refs.infoBox.value = [
      `Métrica actual: ${this.metric.name}`,
      '',
      this.metric.formulaText,
      this.metric.notes ? `\nNotas: ${this.metric.notes}` : '',
      '',
      `Herramienta: ${toolLabels[this.state.toolMode]}`,
      `activeA = ${activeAText}`,
      `activeB = ${activeBText}`,
      `Elementos: bolas=${this.state.balls.length}, segmentos=${this.state.segments.length}, líneas=${this.state.lines.length}`,
      `Estado: ${this.state.infoMessage}`,
      warningText
    ]
      .filter(Boolean)
      .join('\n');

    this.renderer.markDirty();
  }
}
