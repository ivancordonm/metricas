import type { AppState } from '../types';
import { cloneState } from '../types';

export class HistoryManager {
  private readonly maxSnapshots: number;

  private past: AppState[] = [];

  private future: AppState[] = [];

  constructor(maxSnapshots = 100) {
    this.maxSnapshots = maxSnapshots;
  }

  record(state: AppState): void {
    this.past.push(cloneState(state));
    if (this.past.length > this.maxSnapshots) {
      this.past.shift();
    }
    this.future = [];
  }

  undo(current: AppState): AppState | null {
    const prev = this.past.pop();
    if (!prev) {
      return null;
    }
    this.future.push(cloneState(current));
    return cloneState(prev);
  }

  redo(current: AppState): AppState | null {
    const next = this.future.pop();
    if (!next) {
      return null;
    }
    this.past.push(cloneState(current));
    return cloneState(next);
  }

  clear(): void {
    this.past = [];
    this.future = [];
  }
}
