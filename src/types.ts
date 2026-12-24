export type AppTab = 'gym' | 'flow' | 'recovery';

export type GameId = 'schulte' | 'flanker' | 'nback' | 'anchor' | 'sudoku';

export type SudokuDifficulty = 'easy' | 'medium' | 'hard' | 'expert';

export interface ThoughtItem {
  id: string;
  text: string;
  source: 'brain-dump' | 'blackhole';
  createdAt: number;
  archived?: boolean;
}

export interface FlowSession {
  id: string;
  goal: string;
  durationSeconds: number;
  dateKey: string; // YYYY-MM-DD
  endedAt: number;
}

export interface GameRecord {
  id: string;
  game: GameId;
  dateKey: string;
  timestamp: number;
  /** Primary numeric score used for 7-day trend (e.g. accuracy %, or inverted/raw time) */
  accuracy?: number;
  durationSeconds?: number;
  avgReactionMs?: number;
  detail?: string; // e.g. "4x4", "2-Back", "medium", "daily"
}

export interface GameBests {
  schulte: Partial<Record<'3' | '4' | '5', number>>; // best seconds
  flanker: {
    bestAccuracy: number;
    bestReactionMs: number | null;
  };
  nback: Partial<Record<'1' | '2', number>>; // best accuracy %
  anchor: {
    completedCount: number;
  };
  sudoku: Partial<Record<SudokuDifficulty, number>>; // best seconds
  sudokuDailyCompleted: string[]; // array of YYYY-MM-DD
}

export interface SudokuCheckpoint {
  mode: 'free' | 'daily';
  dateKey?: string;
  difficulty: SudokuDifficulty;
  puzzle: number[]; // 81 cells, 0 = empty
  solution: number[]; // 81 cells
  values: number[]; // 81 cells current user values
  notes: number[][]; // 81 arrays of candidate digits
  elapsedSeconds: number;
  hintsUsed: number;
  completed: boolean;
  savedAt: number;
}

export interface QuietFlowState {
  muted: boolean;
  thoughts: ThoughtItem[];
  flowSessions: FlowSession[];
  gameRecords: GameRecord[];
  bests: GameBests;
}

export interface PendingRecovery {
  durationSeconds: number;
  suggestedMinutes: number;
  goal: string;
  autoStart: boolean;
}
