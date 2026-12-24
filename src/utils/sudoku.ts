import type { SudokuDifficulty } from '../types';

export interface GeneratedSudoku {
  puzzle: number[];
  solution: number[];
  difficulty: SudokuDifficulty;
}

export interface SudokuHint {
  index: number;
  value: number;
  reason: string;
}

export const DIFFICULTY_META: Record<
  SudokuDifficulty,
  { label: string; clues: number; description: string }
> = {
  easy: { label: '入门', clues: 42, description: '温和起步，轻松进入状态' },
  medium: { label: '标准', clues: 34, description: '舒缓推演，平衡专注度' },
  hard: { label: '进阶', clues: 28, description: '深度思考，适合沉心静气' },
  expert: { label: '专家', clues: 23, description: '极简线索，沉浸式逻辑挑战' },
};

/** Mulberry32 deterministic PRNG for seeded Daily Puzzle */
function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashDateToSeed(dateKey: string): number {
  let hash = 2166136261;
  const input = `quietflow-zen-sudoku-${dateKey}`;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function shuffle<T>(arr: T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function boxIndex(r: number, c: number): number {
  return Math.floor(r / 3) * 3 + Math.floor(c / 3);
}

/**
 * Fast bitmask + MRV solution counter (stops at limit, e.g. 2 for uniqueness check).
 */
export function countSolutions(board: number[], limit = 2): number {
  const rowMask = new Int32Array(9);
  const colMask = new Int32Array(9);
  const boxMask = new Int32Array(9);
  const empty: number[] = [];

  for (let i = 0; i < 81; i++) {
    const v = board[i];
    if (v === 0) {
      empty.push(i);
    } else {
      const r = Math.floor(i / 9);
      const c = i % 9;
      const b = boxIndex(r, c);
      const bit = 1 << v;
      if ((rowMask[r] & bit) || (colMask[c] & bit) || (boxMask[b] & bit)) {
        return 0;
      }
      rowMask[r] |= bit;
      colMask[c] |= bit;
      boxMask[b] |= bit;
    }
  }

  let solutions = 0;

  function popcount(x: number): number {
    let n = 0;
    let v = x;
    while (v) {
      v &= v - 1;
      n++;
    }
    return n;
  }

  function backtrack(remaining: number): void {
    if (solutions >= limit) return;
    if (remaining === 0) {
      solutions++;
      return;
    }

    // MRV: pick empty cell with fewest valid candidates
    let bestPos = -1;
    let bestCandidates = 0;
    let minCount = 10;

    for (let k = 0; k < empty.length; k++) {
      const idx = empty[k];
      if (idx === -1) continue;
      const r = Math.floor(idx / 9);
      const c = idx % 9;
      const b = boxIndex(r, c);
      const used = rowMask[r] | colMask[c] | boxMask[b];
      const candidates = (~used) & 0x3fe; // bits 1..9
      const cnt = popcount(candidates);
      if (cnt === 0) return;
      if (cnt < minCount) {
        minCount = cnt;
        bestPos = k;
        bestCandidates = candidates;
        if (cnt === 1) break;
      }
    }

    const idx = empty[bestPos];
    const r = Math.floor(idx / 9);
    const c = idx % 9;
    const b = boxIndex(r, c);
    empty[bestPos] = -1;

    let mask = bestCandidates;
    while (mask && solutions < limit) {
      const bit = mask & -mask;
      mask ^= bit;
      rowMask[r] |= bit;
      colMask[c] |= bit;
      boxMask[b] |= bit;
      backtrack(remaining - 1);
      rowMask[r] ^= bit;
      colMask[c] ^= bit;
      boxMask[b] ^= bit;
    }

    empty[bestPos] = idx;
  }

  backtrack(empty.length);
  return solutions;
}

/** Generate a full valid 9x9 Sudoku terminal board via randomized backtracking */
function generateFullBoard(rng: () => number): number[] {
  const board = new Array<number>(81).fill(0);
  const rowMask = new Int32Array(9);
  const colMask = new Int32Array(9);
  const boxMask = new Int32Array(9);

  function fill(idx: number): boolean {
    if (idx === 81) return true;
    const r = Math.floor(idx / 9);
    const c = idx % 9;
    const b = boxIndex(r, c);
    const digits = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], rng);

    for (const d of digits) {
      const bit = 1 << d;
      if ((rowMask[r] & bit) || (colMask[c] & bit) || (boxMask[b] & bit)) continue;
      board[idx] = d;
      rowMask[r] |= bit;
      colMask[c] |= bit;
      boxMask[b] |= bit;
      if (fill(idx + 1)) return true;
      board[idx] = 0;
      rowMask[r] ^= bit;
      colMask[c] ^= bit;
      boxMask[b] ^= bit;
    }
    return false;
  }

  fill(0);
  return board;
}

/**
 * Generate a unique-solution Sudoku puzzle.
 * Pass an optional numeric seed for deterministic generation (Daily Puzzle).
 */
export function generateSudoku(
  difficulty: SudokuDifficulty,
  seed?: number
): GeneratedSudoku {
  const rng = seed != null ? createRng(seed) : Math.random;
  const solution = generateFullBoard(rng);
  const puzzle = [...solution];
  const targetClues = DIFFICULTY_META[difficulty].clues;

  const indices = shuffle(
    Array.from({ length: 81 }, (_, i) => i),
    rng
  );

  let clues = 81;
  for (const idx of indices) {
    if (clues <= targetClues) break;
    const backup = puzzle[idx];
    puzzle[idx] = 0;

    if (countSolutions(puzzle, 2) === 1) {
      clues--;
    } else {
      puzzle[idx] = backup;
    }
  }

  return { puzzle, solution, difficulty };
}

/** Generate today's deterministic Daily Puzzle */
export function generateDailySudoku(dateKey: string): GeneratedSudoku {
  const seed = hashDateToSeed(dateKey);
  return generateSudoku('medium', seed);
}

/** Return set of cell indices (0..80) that currently have a duplicate in row, col, or 3x3 box */
export function getConflictIndices(values: number[]): Set<number> {
  const conflicts = new Set<number>();

  // Rows
  for (let r = 0; r < 9; r++) {
    const seen = new Map<number, number[]>();
    for (let c = 0; c < 9; c++) {
      const idx = r * 9 + c;
      const v = values[idx];
      if (v === 0) continue;
      const list = seen.get(v) ?? [];
      list.push(idx);
      seen.set(v, list);
    }
    seen.forEach((list) => {
      if (list.length > 1) list.forEach((i) => conflicts.add(i));
    });
  }

  // Columns
  for (let c = 0; c < 9; c++) {
    const seen = new Map<number, number[]>();
    for (let r = 0; r < 9; r++) {
      const idx = r * 9 + c;
      const v = values[idx];
      if (v === 0) continue;
      const list = seen.get(v) ?? [];
      list.push(idx);
      seen.set(v, list);
    }
    seen.forEach((list) => {
      if (list.length > 1) list.forEach((i) => conflicts.add(i));
    });
  }

  // 3x3 Boxes
  for (let br = 0; br < 3; br++) {
    for (let bc = 0; bc < 3; bc++) {
      const seen = new Map<number, number[]>();
      for (let dr = 0; dr < 3; dr++) {
        for (let dc = 0; dc < 3; dc++) {
          const idx = (br * 3 + dr) * 9 + (bc * 3 + dc);
          const v = values[idx];
          if (v === 0) continue;
          const list = seen.get(v) ?? [];
          list.push(idx);
          seen.set(v, list);
        }
      }
      seen.forEach((list) => {
        if (list.length > 1) list.forEach((i) => conflicts.add(i));
      });
    }
  }

  return conflicts;
}

/** Check if the board is completely filled and valid */
export function isSudokuSolved(values: number[], solution: number[]): boolean {
  for (let i = 0; i < 81; i++) {
    if (values[i] !== solution[i]) return false;
  }
  return true;
}

/** Compute valid candidates for an empty cell based on current values */
export function getCellCandidates(values: number[], idx: number): number[] {
  const r = Math.floor(idx / 9);
  const c = idx % 9;
  const br = Math.floor(r / 3) * 3;
  const bc = Math.floor(c / 3) * 3;
  const used = new Set<number>();

  for (let i = 0; i < 9; i++) {
    used.add(values[r * 9 + i]);
    used.add(values[i * 9 + c]);
  }
  for (let dr = 0; dr < 3; dr++) {
    for (let dc = 0; dc < 3; dc++) {
      used.add(values[(br + dr) * 9 + (bc + dc)]);
    }
  }

  const res: number[] = [];
  for (let d = 1; d <= 9; d++) {
    if (!used.has(d)) res.push(d);
  }
  return res;
}

/**
 * Gentle Hint: prefers the currently selected empty/incorrect cell,
 * or otherwise finds the easiest naked-single / fewest-candidate empty cell.
 */
export function getGentleHint(
  values: number[],
  solution: number[],
  selectedIdx: number | null
): SudokuHint | null {
  // 1. If user selected an empty or wrong cell, help with that cell
  if (selectedIdx != null && values[selectedIdx] !== solution[selectedIdx]) {
    const r = Math.floor(selectedIdx / 9) + 1;
    const c = (selectedIdx % 9) + 1;
    const correct = solution[selectedIdx];
    const cands = getCellCandidates(values, selectedIdx);
    const reason =
      values[selectedIdx] !== 0
        ? `第 ${r} 行第 ${c} 列当前数字与终盘不一致，建议调整为 ${correct}。`
        : cands.length === 1 && cands[0] === correct
          ? `第 ${r} 行第 ${c} 列排除同行、同列与同宫后，只剩下唯一候选数 ${correct}。`
          : `第 ${r} 行第 ${c} 列结合行列与宫格排除后，此处应填入 ${correct}。`;
    return { index: selectedIdx, value: correct, reason };
  }

  // 2. Otherwise find the most logical empty cell (fewest candidates)
  let bestIdx = -1;
  let minCands = 10;
  for (let i = 0; i < 81; i++) {
    if (values[i] === solution[i]) continue;
    if (values[i] !== 0) {
      const r = Math.floor(i / 9) + 1;
      const c = (i % 9) + 1;
      return {
        index: i,
        value: solution[i],
        reason: `第 ${r} 行第 ${c} 列已填入的数字似乎与后续推演冲突，这里应为 ${solution[i]}。`,
      };
    }
    const cands = getCellCandidates(values, i);
    if (cands.length < minCands) {
      minCands = cands.length;
      bestIdx = i;
      if (minCands === 1) break;
    }
  }

  if (bestIdx === -1) return null;
  const r = Math.floor(bestIdx / 9) + 1;
  const c = (bestIdx % 9) + 1;
  const correct = solution[bestIdx];
  const reason =
    minCands === 1
      ? `第 ${r} 行第 ${c} 列通过行列与 3×3 宫格排除，唯一可填数字为 ${correct}。`
      : `可以从第 ${r} 行第 ${c} 列入手，结合周边宫格排除，此处应填入 ${correct}。`;
  return { index: bestIdx, value: correct, reason };
}
