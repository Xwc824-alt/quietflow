import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, RotateCcw, Sparkles, Waves } from 'lucide-react';
import { audioEngine } from '../../utils/audio';

interface SchulteGridProps {
  bestTimes: Partial<Record<'3' | '4' | '5', number>>;
  onComplete: (result: {
    size: '3' | '4' | '5';
    durationSeconds: number;
    accuracy: number;
  }) => void;
  onEnterFlow: () => void;
  onBack: () => void;
}

type GridSize = 3 | 4 | 5;

function createShuffledNumbers(size: GridSize): number[] {
  const arr = Array.from({ length: size * size }, (_, i) => i + 1);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export const SchulteGrid: React.FC<SchulteGridProps> = ({
  bestTimes,
  onComplete,
  onEnterFlow,
  onBack,
}) => {
  const [size, setSize] = useState<GridSize>(4);
  const [distractionMode, setDistractionMode] = useState(false);
  const [numbers, setNumbers] = useState<number[]>(() => createShuffledNumbers(4));
  const [nextNum, setNextNum] = useState(1);
  const [mistakes, setMistakes] = useState(0);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [finished, setFinished] = useState(false);
  const [nudgeNum, setNudgeNum] = useState<number | null>(null);
  const nudgeTimer = useRef<number | null>(null);

  const total = size * size;

  useEffect(() => {
    if (!startedAt || finished) return;
    const id = window.setInterval(() => {
      setElapsedMs(Date.now() - startedAt);
    }, 100);
    return () => window.clearInterval(id);
  }, [startedAt, finished]);

  const resetGame = (newSize: GridSize = size) => {
    setSize(newSize);
    setNumbers(createShuffledNumbers(newSize));
    setNextNum(1);
    setMistakes(0);
    setStartedAt(null);
    setElapsedMs(0);
    setFinished(false);
    setNudgeNum(null);
  };

  const handleCellClick = (num: number) => {
    if (finished) return;
    let currentStart = startedAt;
    if (currentStart == null) {
      currentStart = Date.now();
      setStartedAt(currentStart);
    }

    if (num === nextNum) {
      const pitch = 0.88 + (num / total) * 0.28;
      if (num === total) {
        const finalMs = Date.now() - currentStart;
        const durationSeconds = Number((finalMs / 1000).toFixed(1));
        const accuracy = Math.round((total / (total + mistakes)) * 100);
        setElapsedMs(finalMs);
        setFinished(true);
        audioEngine.playCalmChime();
        onComplete({
          size: String(size) as '3' | '4' | '5',
          durationSeconds,
          accuracy,
        });
      } else {
        audioEngine.playWoodTap(pitch);
        setNextNum(num + 1);
      }
    } else {
      setMistakes((m) => m + 1);
      setNudgeNum(num);
      audioEngine.playSoftNudge();
      if (nudgeTimer.current) window.clearTimeout(nudgeTimer.current);
      nudgeTimer.current = window.setTimeout(() => setNudgeNum(null), 320);
    }
  };

  const accuracy = useMemo(() => {
    const clicks = nextNum - 1 + mistakes;
    if (clicks === 0) return 100;
    return Math.round(((nextNum - 1) / clicks) * 100);
  }, [nextNum, mistakes]);

  const bestForSize = bestTimes[String(size) as '3' | '4' | '5'];

  return (
    <div className="relative overflow-hidden rounded-2xl bg-[#1B1F24] border border-white/[0.06] p-5 sm:p-7">
      {/* Ambient peripheral drifting light orbs when Distraction Mode is active */}
      {distractionMode && !finished && (
        <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
          <div className="qf-orb-1 absolute top-16 left-8 w-36 h-36 rounded-full bg-[#7BA693]/20 blur-3xl" />
          <div className="qf-orb-2 absolute bottom-20 right-10 w-44 h-44 rounded-full bg-[#D4A373]/18 blur-3xl" />
          <div className="qf-orb-3 absolute top-1/2 left-4 w-28 h-28 rounded-full bg-[#9AA3AE]/15 blur-2xl" />
          <div className="qf-orb-1 absolute top-24 right-12 w-24 h-24 rounded-full bg-[#7BA693]/16 blur-2xl" />
        </div>
      )}

      <div className="relative z-10">
        {/* Header bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-sm text-[#9AA3AE] hover:text-[#E4E7EC] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            返回热身馆
          </button>

          <div className="flex items-center gap-2">
            {([3, 4, 5] as GridSize[]).map((g) => (
              <button
                key={g}
                onClick={() => {
                  audioEngine.playWoodTap(0.95);
                  resetGame(g);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  size === g
                    ? 'bg-[#7BA693]/20 text-[#7BA693] border border-[#7BA693]/40'
                    : 'bg-[#121417]/70 text-[#9AA3AE] border border-white/[0.05] hover:text-[#E4E7EC]'
                }`}
              >
                {g}×{g}
              </button>
            ))}
          </div>
        </div>

        {/* Title & Distraction toggle */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
          <div>
            <h2 className="text-lg font-medium text-[#E4E7EC]">舒尔特方格</h2>
            <p className="text-xs text-[#9AA3AE] mt-0.5">
              保持视线居中，用余光依次轻点 1 到 {total}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              audioEngine.playWoodTap(1.05);
              setDistractionMode((v) => !v);
            }}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs border transition-all cursor-pointer self-start sm:self-auto ${
              distractionMode
                ? 'bg-[#D4A373]/15 border-[#D4A373]/40 text-[#D4A373]'
                : 'bg-[#121417]/60 border-white/[0.06] text-[#9AA3AE] hover:text-[#E4E7EC]'
            }`}
          >
            <Waves className="w-3.5 h-3.5" />
            环境微扰模式：{distractionMode ? '已开启' : '关闭'}
          </button>
        </div>

        {/* Live calm status */}
        <div className="grid grid-cols-3 gap-3 mb-6">
          <div className="rounded-xl bg-[#121417]/70 border border-white/[0.04] px-3.5 py-2.5 text-center">
            <div className="text-[11px] text-[#66707D]">当前目标</div>
            <div className="text-xl font-medium text-[#7BA693] tabular-nums mt-0.5">
              {finished ? '完成' : nextNum}
            </div>
          </div>
          <div className="rounded-xl bg-[#121417]/70 border border-white/[0.04] px-3.5 py-2.5 text-center">
            <div className="text-[11px] text-[#66707D]">温和计时</div>
            <div className="text-xl font-medium text-[#E4E7EC] tabular-nums mt-0.5">
              {(elapsedMs / 1000).toFixed(1)}s
            </div>
          </div>
          <div className="rounded-xl bg-[#121417]/70 border border-white/[0.04] px-3.5 py-2.5 text-center">
            <div className="text-[11px] text-[#66707D]">历史最佳</div>
            <div className="text-xl font-medium text-[#D4A373] tabular-nums mt-0.5">
              {bestForSize != null ? `${bestForSize.toFixed(1)}s` : '—'}
            </div>
          </div>
        </div>

        {/* Grid or Completion Card */}
        {!finished ? (
          <div className="flex flex-col items-center">
            <div
              className="grid gap-2 sm:gap-2.5 w-full max-w-[360px] mx-auto"
              style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
            >
              {numbers.map((num) => {
                const isDone = num < nextNum;
                const isNudged = nudgeNum === num;
                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => handleCellClick(num)}
                    className={`aspect-square rounded-xl flex items-center justify-center font-medium select-none transition-all duration-200 cursor-pointer ${
                      size === 5 ? 'text-lg sm:text-xl' : 'text-xl sm:text-2xl'
                    } ${
                      isDone
                        ? 'bg-[#7BA693]/12 text-[#7BA693]/45 border border-[#7BA693]/20 scale-[0.98]'
                        : isNudged
                          ? 'bg-[#D4A373]/18 text-[#D4A373] border border-[#D4A373]/40'
                          : 'bg-[#121417] text-[#E4E7EC] border border-white/[0.07] hover:bg-[#22272E] hover:border-[#7BA693]/35 active:scale-95'
                    }`}
                  >
                    {num}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                audioEngine.playWoodTap(0.9);
                resetGame(size);
              }}
              className="mt-6 inline-flex items-center gap-1.5 text-xs text-[#66707D] hover:text-[#9AA3AE] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              重新洗牌
            </button>
          </div>
        ) : (
          <div className="rounded-2xl bg-[#121417]/80 border border-[#7BA693]/25 p-6 text-center max-w-md mx-auto">
            <div className="w-11 h-11 rounded-full bg-[#7BA693]/15 text-[#7BA693] flex items-center justify-center mx-auto mb-3">
              <Sparkles className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-medium text-[#E4E7EC]">视觉通道已收拢</h3>
            <p className="text-xs text-[#9AA3AE] mt-1">
              {size}×{size} 舒尔特方格完成
              {distractionMode ? '（含环境微扰抗干扰）' : ''}
            </p>

            <div className="grid grid-cols-2 gap-3 my-5">
              <div className="rounded-xl bg-[#1B1F24] p-3">
                <div className="text-xs text-[#66707D]">本次耗时</div>
                <div className="text-2xl font-medium text-[#7BA693] tabular-nums mt-0.5">
                  {(elapsedMs / 1000).toFixed(1)}s
                </div>
              </div>
              <div className="rounded-xl bg-[#1B1F24] p-3">
                <div className="text-xs text-[#66707D]">点击准确率</div>
                <div className="text-2xl font-medium text-[#D4A373] tabular-nums mt-0.5">
                  {accuracy}%
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
              <button
                type="button"
                onClick={onEnterFlow}
                className="flex-1 px-4 py-3 rounded-xl bg-[#7BA693] text-[#121417] font-medium text-sm hover:bg-[#8AB5A2] transition-colors cursor-pointer"
              >
                状态已热身，直接进入心流
              </button>
              <button
                type="button"
                onClick={() => resetGame(size)}
                className="px-4 py-3 rounded-xl bg-[#1B1F24] border border-white/[0.08] text-[#9AA3AE] hover:text-[#E4E7EC] text-sm transition-colors cursor-pointer"
              >
                再来一局
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
