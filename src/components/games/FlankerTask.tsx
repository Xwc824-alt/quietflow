import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, RotateCcw, Sparkles } from 'lucide-react';
import { audioEngine } from '../../utils/audio';

interface FlankerTaskProps {
  bestAccuracy: number;
  bestReactionMs: number | null;
  onComplete: (result: { accuracy: number; avgReactionMs: number }) => void;
  onEnterFlow: () => void;
  onBack: () => void;
}

type Direction = 'left' | 'right';

interface Trial {
  center: Direction;
  flanker: Direction;
}

const TOTAL_TRIALS = 20;

function generateTrials(): Trial[] {
  const trials: Trial[] = [];
  for (let i = 0; i < TOTAL_TRIALS; i++) {
    const center: Direction = Math.random() < 0.5 ? 'left' : 'right';
    const congruent = i % 2 === 0;
    const flanker: Direction = congruent ? center : center === 'left' ? 'right' : 'left';
    trials.push({ center, flanker });
  }
  for (let i = trials.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [trials[i], trials[j]] = [trials[j], trials[i]];
  }
  return trials;
}

export const FlankerTask: React.FC<FlankerTaskProps> = ({
  bestAccuracy,
  bestReactionMs,
  onComplete,
  onEnterFlow,
  onBack,
}) => {
  const [phase, setPhase] = useState<'ready' | 'fixation' | 'stimulus' | 'done'>('ready');
  const [trials, setTrials] = useState<Trial[]>(() => generateTrials());
  const [index, setIndex] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [reactionTimes, setReactionTimes] = useState<number[]>([]);
  const [lastFeedback, setLastFeedback] = useState<'ok' | 'soft-miss' | null>(null);

  const stimulusStartRef = useRef<number>(0);
  const timerRef = useRef<number | null>(null);

  const scheduleNextTrial = useCallback((nextIdx: number) => {
    setPhase('fixation');
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setIndex(nextIdx);
      stimulusStartRef.current = performance.now();
      setPhase('stimulus');
    }, 380);
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const startSession = () => {
    audioEngine.playWoodTap(1.0);
    setTrials(generateTrials());
    setIndex(0);
    setCorrectCount(0);
    setReactionTimes([]);
    setLastFeedback(null);
    scheduleNextTrial(0);
  };

  const handleAnswer = useCallback(
    (choice: Direction) => {
      if (phase !== 'stimulus') return;
      const rt = Math.round(performance.now() - stimulusStartRef.current);
      const trial = trials[index];
      const isCorrect = choice === trial.center;

      const nextCorrect = isCorrect ? correctCount + 1 : correctCount;
      const nextRts = [...reactionTimes, rt];
      setCorrectCount(nextCorrect);
      setReactionTimes(nextRts);
      setLastFeedback(isCorrect ? 'ok' : 'soft-miss');

      if (isCorrect) {
        audioEngine.playWaterDrop(false);
      } else {
        audioEngine.playSoftNudge();
      }

      if (index + 1 >= TOTAL_TRIALS) {
        const accuracy = Math.round((nextCorrect / TOTAL_TRIALS) * 100);
        const avgReactionMs = Math.round(
          nextRts.reduce((a, b) => a + b, 0) / Math.max(1, nextRts.length)
        );
        setPhase('done');
        audioEngine.playCalmChime();
        onComplete({ accuracy, avgReactionMs });
      } else {
        scheduleNextTrial(index + 1);
      }
    },
    [phase, trials, index, correctCount, reactionTimes, onComplete, scheduleNextTrial]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (phase !== 'stimulus') return;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        handleAnswer('left');
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        handleAnswer('right');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, handleAnswer]);

  const currentTrial = trials[index];
  const avgRt =
    reactionTimes.length > 0
      ? Math.round(reactionTimes.reduce((a, b) => a + b, 0) / reactionTimes.length)
      : 0;
  const finalAccuracy = Math.round((correctCount / TOTAL_TRIALS) * 100);

  const renderArrows = (t: Trial) => {
    const f = t.flanker === 'left' ? '←' : '→';
    const c = t.center === 'left' ? '←' : '→';
    return [f, f, c, f, f];
  };

  return (
    <div className="rounded-2xl bg-[#1B1F24] border border-white/[0.06] p-5 sm:p-7">
      <div className="flex items-center justify-between gap-3 mb-5">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm text-[#9AA3AE] hover:text-[#E4E7EC] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          返回热身馆
        </button>
        <span className="text-xs text-[#66707D]">
          历史最佳：{bestAccuracy > 0 ? `${bestAccuracy}%` : '—'}
          {bestReactionMs != null ? ` · ${bestReactionMs}ms` : ''}
        </span>
      </div>

      <div className="mb-6">
        <h2 className="text-lg font-medium text-[#E4E7EC]">抗干扰箭阵（Flanker）</h2>
        <p className="text-xs text-[#9AA3AE] mt-0.5">
          共 {TOTAL_TRIALS} 题，忽略两侧干扰，仅判断<span className="text-[#7BA693]">最中间</span>箭头的方向（支持键盘 ← / →）
        </p>
      </div>

      {phase === 'ready' && (
        <div className="rounded-2xl bg-[#121417]/80 border border-white/[0.05] p-8 text-center max-w-md mx-auto">
          <div className="text-3xl tracking-[0.35em] text-[#9AA3AE] font-light mb-4 select-none">
            ← ← <span className="text-[#7BA693] font-medium">→</span> ← ←
          </div>
          <p className="text-xs text-[#9AA3AE] leading-relaxed mb-6">
            过滤外部视觉噪音，只回应中心信号。保持舒缓节奏，不必焦虑速度。
          </p>
          <button
            type="button"
            onClick={startSession}
            className="px-6 py-3 rounded-xl bg-[#7BA693] text-[#121417] font-medium text-sm hover:bg-[#8AB5A2] transition-colors cursor-pointer"
          >
            开始 20 题训练
          </button>
        </div>
      )}

      {(phase === 'fixation' || phase === 'stimulus') && (
        <div className="max-w-md mx-auto">
          {/* Calm progress bar */}
          <div className="flex items-center justify-between text-xs text-[#66707D] mb-2">
            <span>第 {index + 1} / {TOTAL_TRIALS} 题</span>
            <span className="text-[#9AA3AE]">
              {lastFeedback === 'ok' ? '已捕捉' : lastFeedback === 'soft-miss' ? '轻缓调整' : '保持居中'}
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-[#121417] overflow-hidden mb-8">
            <div
              className="h-full bg-[#7BA693]/75 transition-all duration-300"
              style={{ width: `${((index + (phase === 'stimulus' ? 0.5 : 0)) / TOTAL_TRIALS) * 100}%` }}
            />
          </div>

          {/* Stimulus stage */}
          <div className="h-40 rounded-2xl bg-[#121417] border border-white/[0.05] flex items-center justify-center mb-6 select-none">
            {phase === 'fixation' ? (
              <div className="w-2.5 h-2.5 rounded-full bg-[#7BA693]/50" />
            ) : (
              <div className="flex items-center gap-3 sm:gap-5 text-3xl sm:text-4xl font-light text-[#E4E7EC]">
                {renderArrows(currentTrial).map((arrow, i) => (
                  <span key={i} className="w-8 text-center">
                    {arrow}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Touch & Desktop response buttons */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleAnswer('left')}
              className="py-4 rounded-xl bg-[#121417] border border-white/[0.08] hover:border-[#7BA693]/45 hover:bg-[#22272E] active:scale-[0.98] text-[#E4E7EC] flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5 text-[#7BA693]" />
              <span className="text-sm font-medium">向左</span>
            </button>
            <button
              type="button"
              onClick={() => handleAnswer('right')}
              className="py-4 rounded-xl bg-[#121417] border border-white/[0.08] hover:border-[#7BA693]/45 hover:bg-[#22272E] active:scale-[0.98] text-[#E4E7EC] flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <span className="text-sm font-medium">向右</span>
              <ArrowRight className="w-5 h-5 text-[#7BA693]" />
            </button>
          </div>
        </div>
      )}

      {phase === 'done' && (
        <div className="rounded-2xl bg-[#121417]/80 border border-[#7BA693]/25 p-6 text-center max-w-md mx-auto">
          <div className="w-11 h-11 rounded-full bg-[#7BA693]/15 text-[#7BA693] flex items-center justify-center mx-auto mb-3">
            <Sparkles className="w-5 h-5" />
          </div>
          <h3 className="text-lg font-medium text-[#E4E7EC]">抗干扰过滤已激活</h3>
          <p className="text-xs text-[#9AA3AE] mt-1">20 轮注意力抑制训练完成</p>

          <div className="grid grid-cols-2 gap-3 my-5">
            <div className="rounded-xl bg-[#1B1F24] p-3">
              <div className="text-xs text-[#66707D]">准确率</div>
              <div className="text-2xl font-medium text-[#7BA693] tabular-nums mt-0.5">
                {finalAccuracy}%
              </div>
            </div>
            <div className="rounded-xl bg-[#1B1F24] p-3">
              <div className="text-xs text-[#66707D]">平均反应时间</div>
              <div className="text-2xl font-medium text-[#D4A373] tabular-nums mt-0.5">
                {avgRt}ms
              </div>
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
              onClick={startSession}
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
