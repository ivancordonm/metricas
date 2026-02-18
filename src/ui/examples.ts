import { ToolMode, type AppState } from '../types';
import { createInitialState, ensureStateConsistency } from './state';

function finalize(state: AppState): AppState {
  state.idCounter = 100;
  ensureStateConsistency(state);
  return state;
}

export function buildExample(exampleId: string): AppState {
  if (exampleId === 'comparacion') {
    const state = createInitialState();
    state.metricId = 'euclidea';
    state.toolMode = ToolMode.BallFree;
    state.ballRadius = 3;
    state.activeA = { x: -4, y: -2 };
    state.activeB = { x: 3, y: 2 };
    state.segments = [{ id: 'seg-1', a: { x: -4, y: -2 }, b: { x: 3, y: 2 } }];
    state.balls = [{ id: 'bal-1', center: { x: 0, y: 0 }, radius: 3, quality: 128 }];
    state.infoMessage = 'Ejemplo 1: alterna Euclídea y Correos para comparar bolas con mismo centro/radio.';
    return finalize(state);
  }

  if (exampleId === 'tierra-mar') {
    const state = createInitialState();
    state.metricId = 'tierra-mar';
    state.toolMode = ToolMode.Segment;
    state.activeA = { x: -6, y: -3 };
    state.activeB = { x: 5, y: 4 };
    state.segments = [{ id: 'seg-1', a: { x: -6, y: -3 }, b: { x: 5, y: 4 } }];
    state.infoMessage = 'Ejemplo 2: Tierra-Mar muestra camino óptimo A→X*→B sobre la frontera y=0.';
    return finalize(state);
  }

  const state = createInitialState();
  state.metricId = 'puerta';
  state.toolMode = ToolMode.Line;
  state.activeA = { x: -3, y: 2 };
  state.activeB = { x: 4, y: -1 };
  state.lines = [{ id: 'lin-1', a: { x: -3, y: 2 }, b: { x: 4, y: -1 } }];
  state.infoMessage = 'Ejemplo 3: Puerta obliga el cruce por el origen cuando se cruza x=0.';
  return finalize(state);
}
