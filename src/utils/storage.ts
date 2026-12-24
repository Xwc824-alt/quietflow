import type {
  FlowSession,
  GameRecord,
  QuietFlowState,
  SudokuCheckpoint,
  SudokuDifficulty,
  ThoughtItem,
} from '../types';

const STORAGE_KEY = 'quietflow_state_v1';
const SUDOKU_FREE_KEY = 'quietflow_sudoku_free_v1';
const SUDOKU_DAILY_KEY = 'quietflow_sudoku_daily_v1';

export function getTodayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getLastNDaysKeys(days = 7): string[] {
  const keys: string[] = [];
  const now = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    keys.push(getTodayKey(d));
  }
  return keys;
}

export function formatShortDate(dateKey: string): string {
  const parts = dateKey.split('-');
  if (parts.length !== 3) return dateKey;
  return `${Number(parts[1])}/${Number(parts[2])}`;
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

const DEFAULT_STATE: QuietFlowState = {
  muted: false,
  thoughts: [],
  flowSessions: [],
  gameRecords: [],
  bests: {
    schulte: {},
    flanker: {
      bestAccuracy: 0,
      bestReactionMs: null,
    },
    nback: {},
    anchor: {
      completedCount: 0,
    },
    sudoku: {},
    sudokuDailyCompleted: [],
  },
};

export function loadState(): QuietFlowState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    const parsed = JSON.parse(raw) as Partial<QuietFlowState>;
    return {
      muted: Boolean(parsed.muted),
      thoughts: Array.isArray(parsed.thoughts) ? parsed.thoughts : [],
      flowSessions: Array.isArray(parsed.flowSessions) ? parsed.flowSessions : [],
      gameRecords: Array.isArray(parsed.gameRecords) ? parsed.gameRecords : [],
      bests: {
        schulte: parsed.bests?.schulte ?? {},
        flanker: {
          bestAccuracy: parsed.bests?.flanker?.bestAccuracy ?? 0,
          bestReactionMs: parsed.bests?.flanker?.bestReactionMs ?? null,
        },
        nback: parsed.bests?.nback ?? {},
        anchor: {
          completedCount: parsed.bests?.anchor?.completedCount ?? 0,
        },
        sudoku: parsed.bests?.sudoku ?? {},
        sudokuDailyCompleted: Array.isArray(parsed.bests?.sudokuDailyCompleted)
          ? parsed.bests!.sudokuDailyCompleted
          : [],
      },
    };
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

export function saveState(state: QuietFlowState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues gracefully
  }
}

export function addThought(
  state: QuietFlowState,
  text: string,
  source: ThoughtItem['source']
): QuietFlowState {
  const trimmed = text.trim();
  if (!trimmed) return state;
  const item: ThoughtItem = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    text: trimmed,
    source,
    createdAt: Date.now(),
  };
  const next: QuietFlowState = {
    ...state,
    thoughts: [item, ...state.thoughts].slice(0, 200),
  };
  saveState(next);
  return next;
}

export function removeThought(state: QuietFlowState, id: string): QuietFlowState {
  const next: QuietFlowState = {
    ...state,
    thoughts: state.thoughts.filter((t) => t.id !== id),
  };
  saveState(next);
  return next;
}

export function clearAllThoughts(state: QuietFlowState): QuietFlowState {
  const next: QuietFlowState = {
    ...state,
    thoughts: [],
  };
  saveState(next);
  return next;
}

export function addFlowSession(
  state: QuietFlowState,
  goal: string,
  durationSeconds: number
): QuietFlowState {
  if (durationSeconds < 5) return state;
  const session: FlowSession = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    goal: goal.trim() || '静心专注',
    durationSeconds,
    dateKey: getTodayKey(),
    endedAt: Date.now(),
  };
  const next: QuietFlowState = {
    ...state,
    flowSessions: [session, ...state.flowSessions].slice(0, 500),
  };
  saveState(next);
  return next;
}

export function recordGameResult(
  state: QuietFlowState,
  record: Omit<GameRecord, 'id' | 'dateKey' | 'timestamp'>,
  bestUpdate?: {
    schulteSize?: '3' | '4' | '5';
    nbackLevel?: '1' | '2';
    sudokuDifficulty?: SudokuDifficulty;
    sudokuDailyDateKey?: string;
  }
): QuietFlowState {
  const fullRecord: GameRecord = {
    ...record,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    dateKey: getTodayKey(),
    timestamp: Date.now(),
  };

  const bests = structuredClone(state.bests);

  if (record.game === 'schulte' && bestUpdate?.schulteSize && record.durationSeconds != null) {
    const prev = bests.schulte[bestUpdate.schulteSize];
    if (prev == null || record.durationSeconds < prev) {
      bests.schulte[bestUpdate.schulteSize] = record.durationSeconds;
    }
  } else if (record.game === 'flanker') {
    if (record.accuracy != null && record.accuracy > bests.flanker.bestAccuracy) {
      bests.flanker.bestAccuracy = record.accuracy;
    }
    if (
      record.avgReactionMs != null &&
      (bests.flanker.bestReactionMs == null || record.avgReactionMs < bests.flanker.bestReactionMs)
    ) {
      bests.flanker.bestReactionMs = record.avgReactionMs;
    }
  } else if (record.game === 'nback' && bestUpdate?.nbackLevel && record.accuracy != null) {
    const prev = bests.nback[bestUpdate.nbackLevel];
    if (prev == null || record.accuracy > prev) {
      bests.nback[bestUpdate.nbackLevel] = record.accuracy;
    }
  } else if (record.game === 'anchor') {
    bests.anchor.completedCount += 1;
  } else if (record.game === 'sudoku') {
    if (bestUpdate?.sudokuDifficulty && record.durationSeconds != null) {
      const prev = bests.sudoku[bestUpdate.sudokuDifficulty];
      if (prev == null || record.durationSeconds < prev) {
        bests.sudoku[bestUpdate.sudokuDifficulty] = record.durationSeconds;
      }
    }
    if (
      bestUpdate?.sudokuDailyDateKey &&
      !bests.sudokuDailyCompleted.includes(bestUpdate.sudokuDailyDateKey)
    ) {
      bests.sudokuDailyCompleted.push(bestUpdate.sudokuDailyDateKey);
    }
  }

  const next: QuietFlowState = {
    ...state,
    gameRecords: [fullRecord, ...state.gameRecords].slice(0, 600),
    bests,
  };
  saveState(next);
  return next;
}

export function loadSudokuCheckpoint(mode: 'free' | 'daily'): SudokuCheckpoint | null {
  try {
    const key = mode === 'daily' ? SUDOKU_DAILY_KEY : SUDOKU_FREE_KEY;
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SudokuCheckpoint;
    if (
      !Array.isArray(parsed.puzzle) ||
      parsed.puzzle.length !== 81 ||
      !Array.isArray(parsed.solution) ||
      parsed.solution.length !== 81 ||
      !Array.isArray(parsed.values) ||
      parsed.values.length !== 81
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveSudokuCheckpoint(checkpoint: SudokuCheckpoint): void {
  try {
    const key = checkpoint.mode === 'daily' ? SUDOKU_DAILY_KEY : SUDOKU_FREE_KEY;
    localStorage.setItem(key, JSON.stringify(checkpoint));
  } catch {
    // Ignore storage error
  }
}

export function clearSudokuCheckpoint(mode: 'free' | 'daily'): void {
  try {
    const key = mode === 'daily' ? SUDOKU_DAILY_KEY : SUDOKU_FREE_KEY;
    localStorage.removeItem(key);
  } catch {
    // Ignore
  }
}
