import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Eraser,
  Eye,
  EyeOff,
  Lightbulb,
  Pencil,
  RefreshCw,
  Sparkles,
  Undo2,
} from 'lucide-react';
import type { SudokuCheckpoint, SudokuDifficulty } from '../../types';
import { audioEngine } from '../../utils/audio';
import {
  formatDuration,
  getTodayKey,
  loadSudokuCheckpoint,
  saveSudokuCheckpoint,
} from '../../utils/storage';
import {
  DIFFICULTY_META,
  generateDailySudoku,
  generateSudoku,
  getConflictIndices,
  getGentleHint,
  isSudokuSolved,
} from '../../utils/sudoku';

interface ZenSudokuProps {
  bestTimes: Partial<Record<SudokuDifficulty, number>>;
  dailyCompletedDates: string[];
  onComplete: (result: {
    difficulty: SudokuDifficulty;
    durationSeconds: number;
    isDaily: boolean;
    dateKey: string;
  }) => void;
  onEnterFlow: () => void;
  onBack: () => void;
}

interface HistorySnapshot {
  values: number[];
  notes: number[][];
}

function emptyNotes(): number[][] {
  return Array.from({ length: 81 }, () => []);
}

function createInitialCheckpoint(
  mode: 'free' | 'daily',
  difficulty: SudokuDifficulty
): SudokuCheckpoint {
  const today = getTodayKey();
  const saved = loadSudokuCheckpoint(mode);

  if (mode === 'daily') {
    if (saved && saved.dateKey === today) {
      return saved;
    }
    const gen = generateDailySudoku(today);
    const fresh: SudokuCheckpoint = {
      mode: 'daily',
      dateKey: today,
      difficulty: 'medium',
      puzzle: gen.puzzle,
      solution: gen.solution,
      values: [...gen.puzzle],
      notes: emptyNotes(),
      elapsedSeconds: 0,
      hintsUsed: 0,
      completed: false,
      savedAt: Date.now(),
    };
    saveSudokuCheckpoint(fresh);
    return fresh;
  }

  if (saved && !saved.completed) {
    return saved;
  }

  const gen = generateSudoku(difficulty);
  const fresh: SudokuCheckpoint = {
    mode: 'free',
    difficulty,
    puzzle: gen.puzzle,
    solution: gen.solution,
    values: [...gen.puzzle],
    notes: emptyNotes(),
    elapsedSeconds: 0,
    hintsUsed: 0,
    completed: false,
    savedAt: Date.now(),
  };
  saveSudokuCheckpoint(fresh);
  return fresh;
}

export const ZenSudoku: React.FC<ZenSudokuProps> = ({
  bestTimes,
  dailyCompletedDates,
  onComplete,
  onEnterFlow,
  onBack,
}) => {
  const [boardState, setBoardState] = useState<SudokuCheckpoint>(() =>
    createInitialCheckpoint('free', 'easy')
  );
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [notesMode, setNotesMode] = useState(false);
  const [hideTimer, setHideTimer] = useState(false);
  const [history, setHistory] = useState<HistorySnapshot[]>([]);
  const [hintBanner, setHintBanner] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);

  const todayKey = getTodayKey();
  const isTodayDailyDone = dailyCompletedDates.includes(todayKey);

  // Auto-save checkpoint whenever boardState changes
  useEffect(() => {
    saveSudokuCheckpoint({ ...boardState, savedAt: Date.now() });
  }, [boardState]);

  // Gentle upward timer (pauses automatically when solved)
  useEffect(() => {
    if (boardState.completed) return;
    const id = window.setInterval(() => {
      setBoardState((prev) =>
        prev.completed ? prev : { ...prev, elapsedSeconds: prev.elapsedSeconds + 1 }
      );
    }, 1000);
    return () => window.clearInterval(id);
  }, [boardState.completed]);

  const conflicts = useMemo(() => getConflictIndices(boardState.values), [boardState.values]);

  // Count how many of each digit 1..9 are placed (to dim completed digits on keypad)
  const digitCounts = useMemo(() => {
    const counts = new Array<number>(10).fill(0);
    for (const v of boardState.values) {
      if (v >= 1 && v <= 9) counts[v]++;
    }
    return counts;
  }, [boardState.values]);

  const startNewGame = (mode: 'free' | 'daily', diff: SudokuDifficulty = boardState.difficulty) => {
    setGenerating(true);
    setHintBanner(null);
    setHistory([]);
    setSelectedIdx(null);
    audioEngine.playWoodTap(1.0);

    // Run in next frame so UI stays responsive
    window.setTimeout(() => {
      if (mode === 'daily') {
        const cp = createInitialCheckpoint('daily', 'medium');
        setBoardState(cp);
      } else {
        const gen = generateSudoku(diff);
        const fresh: SudokuCheckpoint = {
          mode: 'free',
          difficulty: diff,
          puzzle: gen.puzzle,
          solution: gen.solution,
          values: [...gen.puzzle],
          notes: emptyNotes(),
          elapsedSeconds: 0,
          hintsUsed: 0,
          completed: false,
          savedAt: Date.now(),
        };
        setBoardState(fresh);
      }
      setGenerating(false);
    }, 15);
  };

  const pushHistory = useCallback((state: SudokuCheckpoint) => {
    setHistory((prev) => [
      ...prev.slice(-49),
      {
        values: [...state.values],
        notes: state.notes.map((n) => [...n]),
      },
    ]);
  }, []);

  const handleDigitInput = useCallback(
    (digit: number) => {
      if (selectedIdx == null || boardState.completed) return;
      if (boardState.puzzle[selectedIdx] !== 0) {
        audioEngine.playSoftNudge();
        return;
      }

      setHintBanner(null);

      if (notesMode) {
        pushHistory(boardState);
        audioEngine.playWoodTap(1.12);
        setBoardState((prev) => {
          const nextNotes = prev.notes.map((n) => [...n]);
          const cellNotes = nextNotes[selectedIdx];
          if (cellNotes.includes(digit)) {
            nextNotes[selectedIdx] = cellNotes.filter((d) => d !== digit);
          } else {
            nextNotes[selectedIdx] = [...cellNotes, digit].sort((a, b) => a - b);
          }
          return { ...prev, notes: nextNotes };
        });
        return;
      }

      pushHistory(boardState);
      const nextValues = [...boardState.values];
      const nextNotes = boardState.notes.map((n) => [...n]);
      nextValues[selectedIdx] = nextValues[selectedIdx] === digit ? 0 : digit;
      nextNotes[selectedIdx] = [];

      // Auto-clean matching note in same row, col, and 3x3 box when placing a digit
      if (nextValues[selectedIdx] !== 0) {
        const r = Math.floor(selectedIdx / 9);
        const c = selectedIdx % 9;
        const br = Math.floor(r / 3) * 3;
        const bc = Math.floor(c / 3) * 3;
        for (let i = 0; i < 9; i++) {
          nextNotes[r * 9 + i] = nextNotes[r * 9 + i].filter((d) => d !== digit);
          nextNotes[i * 9 + c] = nextNotes[i * 9 + c].filter((d) => d !== digit);
        }
        for (let dr = 0; dr < 3; dr++) {
          for (let dc = 0; dc < 3; dc++) {
            const idx = (br + dr) * 9 + (bc + dc);
            nextNotes[idx] = nextNotes[idx].filter((d) => d !== digit);
          }
        }
      }

      const nextConflicts = getConflictIndices(nextValues);
      const solved = isSudokuSolved(nextValues, boardState.solution);

      if (solved) {
        audioEngine.playCalmChime();
        setBoardState((prev) => ({
          ...prev,
          values: nextValues,
          notes: nextNotes,
          completed: true,
        }));
        onComplete({
          difficulty: boardState.difficulty,
          durationSeconds: boardState.elapsedSeconds,
          isDaily: boardState.mode === 'daily',
          dateKey: boardState.dateKey ?? getTodayKey(),
        });
      } else {
        if (nextConflicts.has(selectedIdx)) {
          audioEngine.playSoftNudge();
        } else {
          audioEngine.playWaterDrop(false);
        }
        setBoardState((prev) => ({
          ...prev,
          values: nextValues,
          notes: nextNotes,
        }));
      }
    },
    [selectedIdx, boardState, notesMode, pushHistory, onComplete]
  );

  const handleErase = useCallback(() => {
    if (selectedIdx == null || boardState.completed) return;
    if (boardState.puzzle[selectedIdx] !== 0) return;
    if (boardState.values[selectedIdx] === 0 && boardState.notes[selectedIdx].length === 0) return;
    pushHistory(boardState);
    audioEngine.playWoodTap(0.85);
    setBoardState((prev) => {
      const nextValues = [...prev.values];
      const nextNotes = prev.notes.map((n) => [...n]);
      nextValues[selectedIdx] = 0;
      nextNotes[selectedIdx] = [];
      return { ...prev, values: nextValues, notes: nextNotes };
    });
  }, [selectedIdx, boardState, pushHistory]);

  const handleUndo = useCallback(() => {
    if (history.length === 0 || boardState.completed) return;
    const last = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    audioEngine.playWoodTap(0.9);
    setBoardState((prev) => ({
      ...prev,
      values: last.values,
      notes: last.notes,
    }));
  }, [history, boardState.completed]);

  const handleHint = () => {
    if (boardState.completed) return;
    const hint = getGentleHint(boardState.values, boardState.solution, selectedIdx);
    if (!hint) return;

    pushHistory(boardState);
    setSelectedIdx(hint.index);
    setHintBanner(hint.reason);

    const nextValues = [...boardState.values];
    const nextNotes = boardState.notes.map((n) => [...n]);
    nextValues[hint.index] = hint.value;
    nextNotes[hint.index] = [];

    const solved = isSudokuSolved(nextValues, boardState.solution);
    if (solved) {
      audioEngine.playCalmChime();
      setBoardState((prev) => ({
        ...prev,
        values: nextValues,
        notes: nextNotes,
        hintsUsed: prev.hintsUsed + 1,
        completed: true,
      }));
      onComplete({
        difficulty: boardState.difficulty,
        durationSeconds: boardState.elapsedSeconds,
        isDaily: boardState.mode === 'daily',
        dateKey: boardState.dateKey ?? getTodayKey(),
      });
    } else {
      audioEngine.playWaterDrop(true);
      setBoardState((prev) => ({
        ...prev,
        values: nextValues,
        notes: nextNotes,
        hintsUsed: prev.hintsUsed + 1,
      }));
    }
  };

  // Desktop keyboard support
  const handleDigitRef = useRef(handleDigitInput);
  handleDigitRef.current = handleDigitInput;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (boardState.completed) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (e.key >= '1' && e.key <= '9') {
        e.preventDefault();
        handleDigitRef.current(Number(e.key));
      } else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
        e.preventDefault();
        handleErase();
      } else if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        setNotesMode((m) => !m);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
      } else if (selectedIdx != null && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        const r = Math.floor(selectedIdx / 9);
        const c = selectedIdx % 9;
        let nr = r;
        let nc = c;
        if (e.key === 'ArrowUp') nr = (r + 8) % 9;
        if (e.key === 'ArrowDown') nr = (r + 1) % 9;
        if (e.key === 'ArrowLeft') nc = (c + 8) % 9;
        if (e.key === 'ArrowRight') nc = (c + 1) % 9;
        setSelectedIdx(nr * 9 + nc);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [boardState.completed, selectedIdx, handleErase, handleUndo]);

  const selectedVal = selectedIdx != null ? boardState.values[selectedIdx] : 0;
  const selR = selectedIdx != null ? Math.floor(selectedIdx / 9) : -1;
  const selC = selectedIdx != null ? selectedIdx % 9 : -1;
  const selBox = selectedIdx != null ? Math.floor(selR / 3) * 3 + Math.floor(selC / 3) : -1;

  const bestForDiff = bestTimes[boardState.difficulty];

  return (
    <div className="rounded-2xl bg-[#1B1F24] border border-white/[0.06] p-4 sm:p-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm text-[#9AA3AE] hover:text-[#E4E7EC] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          返回热身馆
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => startNewGame('daily')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
              boardState.mode === 'daily'
                ? 'bg-[#D4A373]/18 border-[#D4A373]/45 text-[#D4A373]'
                : 'bg-[#121417]/70 border-white/[0.06] text-[#9AA3AE] hover:text-[#E4E7EC]'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            今日数独{isTodayDailyDone ? ' ✓' : ''}
          </button>

          <button
            type="button"
            onClick={() => setHideTimer((h) => !h)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs bg-[#121417]/70 border border-white/[0.06] text-[#9AA3AE] hover:text-[#E4E7EC] transition-colors cursor-pointer"
            title={hideTimer ? '显示计时' : '隐藏计时'}
          >
            {hideTimer ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span className="tabular-nums">
              {hideTimer ? '已隐藏' : formatDuration(boardState.elapsedSeconds)}
            </span>
          </button>
        </div>
      </div>

      {/* Difficulty selector + New Game */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-1.5 flex-wrap">
          {(['easy', 'medium', 'hard', 'expert'] as SudokuDifficulty[]).map((diff) => {
            const active = boardState.mode === 'free' && boardState.difficulty === diff;
            return (
              <button
                key={diff}
                type="button"
                onClick={() => startNewGame('free', diff)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#7BA693]/20 text-[#7BA693] border border-[#7BA693]/40'
                    : 'bg-[#121417]/70 text-[#9AA3AE] border border-white/[0.05] hover:text-[#E4E7EC]'
                }`}
              >
                {DIFFICULTY_META[diff].label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          disabled={generating}
          onClick={() =>
            startNewGame(
              boardState.mode === 'daily' ? 'free' : 'free',
              boardState.difficulty
            )
          }
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs bg-[#121417] border border-white/[0.07] text-[#9AA3AE] hover:text-[#E4E7EC] hover:border-[#7BA693]/35 transition-colors cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${generating ? 'animate-spin' : ''}`} />
          新一局
        </button>
      </div>

      {/* Subtle status info */}
      <div className="flex items-center justify-between text-[11px] text-[#66707D] mb-3 px-0.5">
        <span>
          {boardState.mode === 'daily'
            ? `每日一题 · ${boardState.dateKey}（自动存档）`
            : `静心数独 · ${DIFFICULTY_META[boardState.difficulty].label}（自动存档）`}
        </span>
        <span>
          最佳：{bestForDiff != null ? formatDuration(bestForDiff) : '—'}
        </span>
      </div>

      {/* Gentle Hint Banner */}
      {hintBanner && (
        <div className="mb-3 rounded-xl bg-[#7BA693]/10 border border-[#7BA693]/25 px-3.5 py-2.5 text-xs text-[#C7DDD2] flex items-start gap-2">
          <Lightbulb className="w-4 h-4 text-[#D4A373] shrink-0 mt-0.5" />
          <span className="leading-relaxed">{hintBanner}</span>
        </div>
      )}

      {/* Main 9x9 Sudoku Grid */}
      <div className="w-full max-w-[430px] mx-auto">
        <div className="grid grid-cols-9 rounded-xl overflow-hidden border-2 border-[#7BA693]/35 bg-[#121417] select-none aspect-square">
          {boardState.values.map((val, idx) => {
            const r = Math.floor(idx / 9);
            const c = idx % 9;
            const box = Math.floor(r / 3) * 3 + Math.floor(c / 3);
            const isGiven = boardState.puzzle[idx] !== 0;
            const isSelected = selectedIdx === idx;
            const isPeer =
              selectedIdx != null && !isSelected && (r === selR || c === selC || box === selBox);
            const isSameNumber =
              selectedVal !== 0 && val === selectedVal && !isSelected;
            const isConflict = conflicts.has(idx);
            const cellNotes = boardState.notes[idx] ?? [];

            const borderRight =
              c === 2 || c === 5
                ? 'border-r-2 border-r-[#7BA693]/30'
                : c < 8
                  ? 'border-r border-r-white/[0.06]'
                  : '';
            const borderBottom =
              r === 2 || r === 5
                ? 'border-b-2 border-b-[#7BA693]/30'
                : r < 8
                  ? 'border-b border-b-white/[0.06]'
                  : '';

            let bgClass = 'bg-[#121417]';
            if (isSelected) {
              bgClass = 'bg-[#7BA693]/26';
            } else if (isConflict) {
              bgClass = 'bg-[#D4A373]/16';
            } else if (isSameNumber) {
              bgClass = 'bg-[#7BA693]/15';
            } else if (isPeer) {
              bgClass = 'bg-white/[0.035]';
            }

            let textClass = isGiven ? 'text-[#E4E7EC] font-medium' : 'text-[#8EC0AA] font-normal';
            if (isConflict && !isGiven) {
              textClass = 'text-[#D4A373] font-medium';
            } else if (isConflict && isGiven) {
              textClass = 'text-[#E3B78B] font-medium';
            }

            return (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setSelectedIdx(idx);
                  audioEngine.playWoodTap(0.95);
                }}
                className={`relative flex items-center justify-center transition-colors duration-150 cursor-pointer focus:outline-none ${borderRight} ${borderBottom} ${bgClass}`}
              >
                {val !== 0 ? (
                  <span className={`text-lg sm:text-xl leading-none tabular-nums ${textClass}`}>
                    {val}
                  </span>
                ) : cellNotes.length > 0 ? (
                  <div className="grid grid-cols-3 grid-rows-3 w-full h-full p-0.5 place-items-center">
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                      <span
                        key={n}
                        className={`text-[9px] sm:text-[10px] leading-none tabular-nums ${
                          cellNotes.includes(n)
                            ? selectedVal === n
                              ? 'text-[#D4A373] font-medium'
                              : 'text-[#8B95A1]'
                            : 'opacity-0'
                        }`}
                      >
                        {n}
                      </span>
                    ))}
                  </div>
                ) : null}
              </button>
            );
          })}
        </div>

        {/* Completion Card OR Mobile-friendly Controls */}
        {boardState.completed ? (
          <div className="mt-5 rounded-2xl bg-[#121417]/90 border border-[#7BA693]/30 p-5 text-center">
            <div className="w-10 h-10 rounded-full bg-[#7BA693]/15 text-[#7BA693] flex items-center justify-center mx-auto mb-2.5">
              <Sparkles className="w-5 h-5" />
            </div>
            <h3 className="text-base font-medium text-[#E4E7EC]">
              {boardState.mode === 'daily' ? '今日数独已圆满完成' : '盘面已静心归位'}
            </h3>
            <p className="text-xs text-[#9AA3AE] mt-1 mb-4">
              难度：{DIFFICULTY_META[boardState.difficulty].label} · 用时{' '}
              <span className="text-[#7BA693] tabular-nums">
                {formatDuration(boardState.elapsedSeconds)}
              </span>
              {boardState.hintsUsed > 0 ? ` · 使用温和提示 ${boardState.hintsUsed} 次` : ''}
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={onEnterFlow}
                className="flex-1 px-4 py-3 rounded-xl bg-[#7BA693] text-[#121417] font-medium text-sm hover:bg-[#8AB5A2] transition-colors cursor-pointer"
              >
                状态已就绪，进入心流舱
              </button>
              <button
                type="button"
                onClick={() => startNewGame('free', boardState.difficulty)}
                className="px-4 py-3 rounded-xl bg-[#1B1F24] border border-white/[0.08] text-[#9AA3AE] hover:text-[#E4E7EC] text-sm transition-colors cursor-pointer"
              >
                再来一局
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {/* Quick Tool Row */}
            <div className="grid grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => {
                  audioEngine.playWoodTap(1.05);
                  setNotesMode((m) => !m);
                }}
                className={`py-2.5 rounded-xl border text-xs flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                  notesMode
                    ? 'bg-[#7BA693]/20 border-[#7BA693]/45 text-[#7BA693]'
                    : 'bg-[#121417] border-white/[0.06] text-[#9AA3AE] hover:text-[#E4E7EC]'
                }`}
              >
                <Pencil className="w-4 h-4" />
                <span>笔记 {notesMode ? '开' : '关'}</span>
              </button>

              <button
                type="button"
                disabled={history.length === 0}
                onClick={handleUndo}
                className={`py-2.5 rounded-xl border text-xs flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                  history.length === 0
                    ? 'bg-[#121417]/50 border-white/[0.04] text-[#4E5763] cursor-not-allowed'
                    : 'bg-[#121417] border-white/[0.06] text-[#9AA3AE] hover:text-[#E4E7EC]'
                }`}
              >
                <Undo2 className="w-4 h-4" />
                <span>撤销</span>
              </button>

              <button
                type="button"
                onClick={handleErase}
                className="py-2.5 rounded-xl bg-[#121417] border border-white/[0.06] text-xs text-[#9AA3AE] hover:text-[#E4E7EC] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer"
              >
                <Eraser className="w-4 h-4" />
                <span>擦除</span>
              </button>

              <button
                type="button"
                onClick={handleHint}
                className="py-2.5 rounded-xl bg-[#121417] border border-[#D4A373]/25 text-xs text-[#D4A373] hover:bg-[#D4A373]/10 flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer"
              >
                <Lightbulb className="w-4 h-4" />
                <span>温和提示</span>
              </button>
            </div>

            {/* Large Touch-Friendly 1-9 Keypad */}
            <div className="grid grid-cols-9 gap-1.5 sm:gap-2">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => {
                const count = digitCounts[num];
                const allPlaced = count >= 9;
                const remaining = Math.max(0, 9 - count);
                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => handleDigitInput(num)}
                    className={`h-13 sm:h-14 rounded-xl border flex flex-col items-center justify-center transition-all active:scale-95 cursor-pointer ${
                      allPlaced
                        ? 'bg-[#121417]/40 border-white/[0.03] text-[#4B5460]'
                        : notesMode
                          ? 'bg-[#121417] border-[#7BA693]/30 text-[#9BC3B1] hover:bg-[#22272E]'
                          : 'bg-[#121417] border-white/[0.08] text-[#E4E7EC] hover:bg-[#22272E] hover:border-[#7BA693]/40'
                    }`}
                  >
                    <span className="text-lg sm:text-xl font-medium leading-none tabular-nums">
                      {num}
                    </span>
                    <span className="text-[9px] text-[#66707D] mt-1 tabular-nums">
                      {allPlaced ? '满' : remaining}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
