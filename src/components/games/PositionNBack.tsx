import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, CheckCircle2, RotateCcw, Sparkles } from 'lucide-react';
import { audioEngine } from '../../utils/audio';

interface PositionNBackProps {
  bestAccuracies: Partial<Record<'1' | '2', number>>;
  onComplete: (result: { nLevel: '1' | '2'; accuracy: number }) => void;
  onEnterFlow: () => void;
  onBack: () => void;
}

const TOTAL_ROUNDS = 15;
const STEP_MS = 2200;
const LIT_MS = 750;

function generateSequence(n: number): number[] {
  const seq: number[] = [];
  for (let i = 0; i < TOTAL_ROUNDS; i++) {
    if (i >= n && Math.random() < 0.36) {
      seq.push(seq[i - n]);
    } else {
      let pos = Math.floor(Math.random() * 9);
      if (i >= n && pos === seq[i - n]) {
        pos = (pos + 1 + Math.floor(Math.random() * 7)) % 9;
      }
      seq.push(pos);
    }
  }
  return seq;
}

export const PositionNBack: React.FC<PositionNBackProps> = ({
  bestAccuracies,
  onComplete,
  onEnterFlow,
  onBack,
}) => {
  const [nLevel, setNLevel] = useState<1 | 2>(1);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'done'>('ready');
  const [round, setRound] = useState(0);
  const [activeCell, setActiveCell] = useState<number | null>(null);
  const [respondedThisRound, setRespondedThisRound] = useState(false);
  const [roundFeedback, setRoundFeedback] = useState<'match' | 'nudge' | null>(null);
  const [summary, setSummary] = useState({ accuracy: 100, hits: 0, totalMatches: 0, falseAlarms: 0 });

  const seqRef = useRef<number[]>([]);
  const respondedRef = useRef<boolean>(false);
  const statsRef = useRef({ hits: 0, correctRejects: 0, falseAlarms: 0, misses: 0, totalMatches: 0 });
  const stepTimerRef = useRef<number | null>(null);
  const litTimerRef = useRef<number | null>(null);

  const clearTimers = () => {
    if (stepTimerRef.current) window.clearTimeout(stepTimerRef.current);
    if (litTimerRef.current) window.clearTimeout(litTimerRef.current);
  };

  useEffect(() => clearTimers, []);

  const evaluatePreviousRound = useCallback(
    (prevIdx: number, n: number) => {
      if (prevIdx < n) return;
      const isMatch = seqRef.current[prevIdx] === seqRef.current[prevIdx - n];
      if (isMatch) {
        statsRef.current.totalMatches += 1;
        if (!respondedRef.current) {
          statsRef.current.misses += 1;
        }
      } else if (!respondedRef.current) {
        statsRef.current.correctRejects += 1;
      }
    },
    []
  );

  const runRound = useCallback(
    (idx: number, n: number) => {
      if (idx > 0) {
        evaluatePreviousRound(idx - 1, n);
      }

      if (idx >= TOTAL_ROUNDS) {
        clearTimers();
        setActiveCell(null);
        const s = statsRef.current;
        const scorable = TOTAL_ROUNDS - n;
        const correct = s.hits + s.correctRejects;
        const accuracy = Math.round((correct / Math.max(1, scorable)) * 100);
        setSummary({
          accuracy,
          hits: s.hits,
          totalMatches: s.totalMatches,
          falseAlarms: s.falseAlarms,
        });
        setPhase('done');
        audioEngine.playCalmChime();
        onComplete({ nLevel: String(n) as '1' | '2', accuracy });
        return;
      }

      setRound(idx);
      respondedRef.current = false;
      setRespondedThisRound(false);
      setRoundFeedback(null);
      setActiveCell(seqRef.current[idx]);
      audioEngine.playWoodTap(0.92);

      litTimerRef.current = window.setTimeout(() => {
        setActiveCell(null);
      }, LIT_MS);

      stepTimerRef.current = window.setTimeout(() => {
        runRound(idx + 1, n);
      }, STEP_MS);
    },
    [evaluatePreviousRound, onComplete]
  );

  const startSession = (level: 1 | 2 = nLevel) => {
    clearTimers();
    setNLevel(level);
    seqRef.current = generateSequence(level);
    statsRef.current = { hits: 0, correctRejects: 0, falseAlarms: 0, misses: 0, totalMatches: 0 };
    setPhase('playing');
    runRound(0, level);
  };

  const handleMatchPress = useCallback(() => {
    if (phase !== 'playing' || respondedRef.current || round < nLevel) return;
    respondedRef.current = true;
    setRespondedThisRound(true);

    const isMatch = seqRef.current[round] === seqRef.current[round - nLevel];
    if (isMatch) {
      statsRef.current.hits += 1;
      setRoundFeedback('match');
      audioEngine.playWaterDrop(true);
    } else {
      statsRef.current.falseAlarms += 1;
      setRoundFeedback('nudge');
      audioEngine.playSoftNudge();
    }
  }, [phase, round, nLevel]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && phase === 'playing') {
        e.preventDefault();
        handleMatchPress();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, handleMatchPress]);

  const bestAcc = bestAccuracies[String(nLevel) as '1' | '2'];

  return (
    <div className="rounded-2xl bg-[#1B1F24] border border-white/[0.06] p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <button
          onClick={() => {
            clearTimers();
            onBack();
          }}
          className="inline-flex items-center gap-1.5 text-sm text-[#9AA3AE] hover:text-[#E4E7EC] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          返回热身馆
        </button>

        <div className="flex items-center gap-2">
          {([1, 2] as const).map((lv) => (
            <button
              key={lv}
              type="button"
              onClick={() => {
                clearTimers();
                audioEngine.playWoodTap(1.0);
                setNLevel(lv);
                setPhase('ready');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                nLevel === lv
                  ? 'bg-[#7BA693]/20 text-[#7BA693] border border-[#7BA693]/40'
                  : 'bg-[#121417]/70 text-[#9AA3AE] border border-white/[0.05] hover:text-[#E4E7EC]'
              }`}
            >
              {lv}-Back
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
        <div>
          <h2 className="text-lg font-medium text-[#E4E7EC]">记忆扩容（Position {nLevel}-Back）</h2>
          <p className="text-xs text-[#9AA3AE] mt-0.5">
            共 {TOTAL_ROUNDS} 轮，若当前亮起位置与<span className="text-[#7BA693]"> {nLevel} 步前</span>一致，轻点「位置相同」或按空格键
          </p>
        </div>
        <span className="text-xs text-[#66707D]">
          历史最佳：{bestAcc != null ? `${bestAcc}%` : '—'}
        </span>
      </div>

      {phase === 'ready' && (
        <div className="rounded-2xl bg-[#121417]/80 border border-white/[0.05] p-8 text-center max-w-md mx-auto">
          <div className="grid grid-cols-3 gap-2 w-28 mx-auto mb-5">
            {Array.from({ length: 9 }).map((_, i) => (
              <div
                key={i}
                className={`aspect-square rounded-lg border ${
                  i === 4
                    ? 'bg-[#7BA693]/40 border-[#7BA693]/60'
                    : 'bg-[#1B1F24] border-white/[0.05]'
                }`}
              />
            ))}
          </div>
          <p className="text-xs text-[#9AA3AE] leading-relaxed mb-6">
            {nLevel === 1
              ? '1-Back：判断本次方块是否与上一轮位置相同。'
              : '2-Back：判断本次方块是否与两步之前的位置相同。'}
          </p>
          <button
            type="button"
            onClick={() => startSession(nLevel)}
            className="px-6 py-3 rounded-xl bg-[#7BA693] text-[#121417] font-medium text-sm hover:bg-[#8AB5A2] transition-colors cursor-pointer"
          >
            开始 {nLevel}-Back 热身
          </button>
        </div>
      )}

      {phase === 'playing' && (
        <div className="max-w-sm mx-auto">
          <div className="flex items-center justify-between text-xs text-[#66707D] mb-2">
            <span>第 {round + 1} / {TOTAL_ROUNDS} 轮</span>
            <span className="text-[#9AA3AE]">
              {round < nLevel ? `前 ${nLevel} 轮记忆建立中...` : '可作答'}
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-[#121417] overflow-hidden mb-6">
            <div
              className="h-full bg-[#7BA693]/75 transition-all duration-300"
              style={{ width: `${((round + 1) / TOTAL_ROUNDS) * 100}%` }}
            />
          </div>

          <div className="grid grid-cols-3 gap-3 w-full max-w-[280px] mx-auto mb-6">
            {Array.from({ length: 9 }).map((_, idx) => {
              const isLit = activeCell === idx;
              return (
                <div
                  key={idx}
                  className={`aspect-square rounded-2xl border transition-all duration-300 ${
                    isLit
                      ? 'bg-[#7BA693]/45 border-[#7BA693]/80 shadow-[0_0_24px_rgba(123,166,147,0.28)] scale-[0.98]'
                      : 'bg-[#121417] border-white/[0.06]'
                  }`}
                />
              );
            })}
          </div>

          <button
            type="button"
            disabled={round < nLevel || respondedThisRound}
            onClick={handleMatchPress}
            className={`w-full py-3.5 rounded-xl font-medium text-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${
              roundFeedback === 'match'
                ? 'bg-[#7BA693]/25 border border-[#7BA693]/50 text-[#7BA693]'
                : roundFeedback === 'nudge'
                  ? 'bg-[#D4A373]/18 border border-[#D4A373]/40 text-[#D4A373]'
                  : round < nLevel
                    ? 'bg-[#121417]/50 border border-white/[0.04] text-[#66707D] cursor-not-allowed'
                    : 'bg-[#121417] border border-[#7BA693]/35 text-[#E4E7EC] hover:bg-[#22272E] active:scale-[0.98]'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            {roundFeedback === 'match'
              ? '命中位置一致'
              : roundFeedback === 'nudge'
                ? '已记录'
                : '位置相同（空格键）'}
          </button>
        </div>
      )}

      {phase === 'done' && (
        <div className="rounded-2xl bg-[#121417]/80 border border-[#7BA693]/25 p-6 text-center max-w-md mx-auto">
          <div className="w-11 h-11 rounded-full bg-[#7BA693]/15 text-[#7BA693] flex items-center justify-center mx-auto mb-3">
            <Sparkles className="w-5 h-5" />
          </div>
          <h3 className="text-lg font-medium text-[#E4E7EC]">工作记忆已预热</h3>
          <p className="text-xs text-[#9AA3AE] mt-1">
            {nLevel}-Back 完成（命中 {summary.hits}/{summary.totalMatches}，误触 {summary.falseAlarms} 次）
          </p>

          <div className="rounded-xl bg-[#1B1F24] p-4 my-5">
            <div className="text-xs text-[#66707D]">综合准确率</div>
            <div className="text-3xl font-medium text-[#7BA693] tabular-nums mt-1">
              {summary.accuracy}%
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={onEnterFlow}
              className="flex-1 px-4 py-3 rounded-xl bg-[#7BA693] text-[#121417] font-medium text-sm hover:bg-[#8AB5A2] transition-colors cursor-pointer"
            >
              状态已热身，直接进入心流
            </button>
            <button
              type="button"
              onClick={() => startSession(nLevel)}
              className="px-4 py-3 rounded-xl bg-[#1B1F24] border border-white/[0.08] text-[#9AA3AE] hover:text-[#E4E7EC] text-sm inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              再来一局
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
