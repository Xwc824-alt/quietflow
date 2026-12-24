import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  Clock,
  Play,
  RotateCcw,
  Sparkles,
  Trash2,
  Trophy,
  Wind,
  X,
} from 'lucide-react';
import type { GameId, PendingRecovery, QuietFlowState } from '../types';
import { audioEngine } from '../utils/audio';
import {
  formatDuration,
  formatShortDate,
  getLastNDaysKeys,
  getTodayKey,
} from '../utils/storage';
import { DIFFICULTY_META } from '../utils/sudoku';

interface RecoveryStatsProps {
  state: QuietFlowState;
  pendingRecovery: PendingRecovery | null;
  onDismissRecovery: () => void;
  onRemoveThought: (id: string) => void;
  onClearThoughts: () => void;
}

type BreathPhase = 'idle' | 'inhale1' | 'inhale2' | 'exhale' | 'done';

const TOTAL_CYCLES = 5;
const PHASE_DURATIONS = {
  inhale1: 2500, // First deep inhale through nose
  inhale2: 1500, // Second short top-up inhale
  exhale: 6000, // Long slow exhale
};

const PHASE_COPY: Record<BreathPhase, { title: string; subtitle: string; scale: number }> = {
  idle: {
    title: '生理性叹息',
    subtitle: '两段吸气 + 缓慢长呼气，循环 5 轮快速安抚自主神经',
    scale: 0.72,
  },
  inhale1: {
    title: '第一段吸气',
    subtitle: '经鼻深吸一口气，感受胸腔温和舒展',
    scale: 1.0,
  },
  inhale2: {
    title: '第二段补吸',
    subtitle: '再轻吸一小口，将肺泡完全充盈',
    scale: 1.18,
  },
  exhale: {
    title: '缓慢长呼气',
    subtitle: '如叹气般经口缓缓吐尽，松开双肩与眉心',
    scale: 0.65,
  },
  done: {
    title: '5 轮回血完成',
    subtitle: '神经系统已柔和降温，喝口温水，稍作走动吧',
    scale: 0.8,
  },
};

export const RecoveryStats: React.FC<RecoveryStatsProps> = ({
  state,
  pendingRecovery,
  onDismissRecovery,
  onRemoveThought,
  onClearThoughts,
}) => {
  const [breathPhase, setBreathPhase] = useState<BreathPhase>('idle');
  const [cycle, setCycle] = useState(1);
  const [selectedTrendGame, setSelectedTrendGame] = useState<GameId>('schulte');
  const timerRef = useRef<number | null>(null);

  const stopBreathing = () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setBreathPhase('idle');
    setCycle(1);
  };

  const runBreathStep = (currentCycle: number, phase: 'inhale1' | 'inhale2' | 'exhale') => {
    setCycle(currentCycle);
    setBreathPhase(phase);
    audioEngine.playBreathCue(phase);

    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      if (phase === 'inhale1') {
        runBreathStep(currentCycle, 'inhale2');
      } else if (phase === 'inhale2') {
        runBreathStep(currentCycle, 'exhale');
      } else if (currentCycle < TOTAL_CYCLES) {
        runBreathStep(currentCycle + 1, 'inhale1');
      } else {
        setBreathPhase('done');
        audioEngine.playCalmChime();
      }
    }, PHASE_DURATIONS[phase]);
  };

  // Auto-start Physiological Sigh when coming directly from "Exit Flow"
  useEffect(() => {
    if (pendingRecovery?.autoStart) {
      runBreathStep(1, 'inhale1');
    }
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingRecovery]);

  const last7Days = useMemo(() => getLastNDaysKeys(7), []);
  const todayKey = getTodayKey();

  // Daily flow minutes for last 7 days
  const flow7Days = useMemo(() => {
    return last7Days.map((day) => {
      const totalSecs = state.flowSessions
        .filter((s) => s.dateKey === day)
        .reduce((acc, s) => acc + s.durationSeconds, 0);
      return {
        day,
        label: formatShortDate(day),
        minutes: Math.round(totalSecs / 60),
        seconds: totalSecs,
      };
    });
  }, [last7Days, state.flowSessions]);

  const todayFlowSeconds =
    flow7Days.find((d) => d.day === todayKey)?.seconds ?? 0;
  const maxFlowMinutes = Math.max(10, ...flow7Days.map((d) => d.minutes));

  // 7-day trend for selected mini-game
  const gameTrend7Days = useMemo(() => {
    return last7Days.map((day) => {
      const records = state.gameRecords.filter(
        (r) => r.game === selectedTrendGame && r.dateKey === day
      );
      if (records.length === 0) {
        return { day, label: formatShortDate(day), value: null as number | null };
      }
      if (selectedTrendGame === 'schulte' || selectedTrendGame === 'sudoku') {
        const bestSec = Math.min(
          ...records.map((r) => r.durationSeconds ?? Infinity)
        );
        return {
          day,
          label: formatShortDate(day),
          value: Number.isFinite(bestSec) ? Number(bestSec.toFixed(1)) : null,
        };
      }
      if (selectedTrendGame === 'anchor') {
        return { day, label: formatShortDate(day), value: records.length };
      }
      const avgAcc = Math.round(
        records.reduce((a, r) => a + (r.accuracy ?? 0), 0) / records.length
      );
      return { day, label: formatShortDate(day), value: avgAcc };
    });
  }, [last7Days, state.gameRecords, selectedTrendGame]);

  const trendValues = gameTrend7Days
    .map((d) => d.value)
    .filter((v): v is number => v != null);
  const maxTrendVal = Math.max(1, ...trendValues);

  const phaseMeta = PHASE_COPY[breathPhase];
  const transitionMs =
    breathPhase === 'inhale1'
      ? 2400
      : breathPhase === 'inhale2'
        ? 1400
        : breathPhase === 'exhale'
          ? 5800
          : 700;

  return (
    <div className="space-y-6">
      {/* 1. Auto Recovery & Physiological Sigh Card */}
      <section className="rounded-2xl bg-[#1B1F24] border border-white/[0.06] p-5 sm:p-6">
        {pendingRecovery && (
          <div className="mb-5 rounded-xl bg-[#7BA693]/12 border border-[#7BA693]/28 px-4 py-3 flex items-start justify-between gap-3">
            <div>
              <div className="text-xs text-[#7BA693] font-medium flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                本次心流已完成 · 「{pendingRecovery.goal}」
              </div>
              <p className="text-xs text-[#C7DDD2] mt-1">
                专注时长 <span className="tabular-nums font-medium">{formatDuration(pendingRecovery.durationSeconds)}</span>，
                按 1/5 比例建议神经回血休息{' '}
                <span className="text-[#D4A373] font-medium">
                  {pendingRecovery.suggestedMinutes} 分钟
                </span>
                。
              </p>
            </div>
            <button
              type="button"
              onClick={onDismissRecovery}
              className="p-1 text-[#9AA3AE] hover:text-[#E4E7EC] cursor-pointer"
              aria-label="关闭本次小结"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Wind className="w-4 h-4 text-[#7BA693]" />
            <h2 className="text-base font-medium text-[#E4E7EC]">
              生理性叹息 · 神经回血
            </h2>
          </div>
          {breathPhase !== 'idle' && breathPhase !== 'done' && (
            <span className="text-xs text-[#9AA3AE] tabular-nums">
              第 {cycle} / {TOTAL_CYCLES} 轮
            </span>
          )}
        </div>

        {/* Breathing Animation Orb */}
        <div className="flex flex-col items-center py-5">
          <div className="relative w-44 h-44 flex items-center justify-center mb-5">
            {/* Soft outer aura */}
            <div
              className="absolute inset-0 rounded-full bg-[#7BA693]/14 blur-2xl"
              style={{
                transform: `scale(${phaseMeta.scale * 1.08})`,
                transition: `transform ${transitionMs}ms ease-in-out`,
              }}
            />
            {/* Expanding ring */}
            <div
              className="w-32 h-32 rounded-full border border-[#7BA693]/45 bg-gradient-to-br from-[#7BA693]/28 to-[#7BA693]/10 flex items-center justify-center"
              style={{
                transform: `scale(${phaseMeta.scale})`,
                transition: `transform ${transitionMs}ms ease-in-out`,
              }}
            >
              <div className="w-10 h-10 rounded-full bg-[#7BA693]/35 flex items-center justify-center">
                <div className="w-3 h-3 rounded-full bg-[#D4A373]/80" />
              </div>
            </div>
          </div>

          <h3 className="text-base font-medium text-[#E4E7EC]">{phaseMeta.title}</h3>
          <p className="text-xs text-[#9AA3AE] mt-1 text-center max-w-xs">
            {phaseMeta.subtitle}
          </p>

          <div className="mt-5 flex items-center gap-2.5">
            {breathPhase === 'idle' || breathPhase === 'done' ? (
              <button
                type="button"
                onClick={() => runBreathStep(1, 'inhale1')}
                className="px-5 py-2.5 rounded-xl bg-[#7BA693] text-[#121417] font-medium text-xs sm:text-sm hover:bg-[#8AB5A2] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {breathPhase === 'done' ? (
                  <>
                    <RotateCcw className="w-3.5 h-3.5" />
                    再来 5 轮呼吸引导
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current" />
                    开始 5 轮呼吸引导
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={stopBreathing}
                className="px-4 py-2 rounded-xl bg-[#121417] border border-white/[0.08] text-xs text-[#9AA3AE] hover:text-[#E4E7EC] transition-colors cursor-pointer"
              >
                结束引导
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 2. Daily Flow Duration & 7-Day Calm Chart */}
      <section className="rounded-2xl bg-[#1B1F24] border border-white/[0.06] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <div>
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#7BA693]" />
              <h2 className="text-base font-medium text-[#E4E7EC]">近 7 天心流时长</h2>
            </div>
            <p className="text-xs text-[#66707D] mt-0.5">
              无打卡惩罚，每一分钟的平静专注都值得记录
            </p>
          </div>
          <div className="text-right">
            <div className="text-[11px] text-[#66707D]">今日累计心流</div>
            <div className="text-lg font-medium text-[#7BA693] tabular-nums">
              {Math.floor(todayFlowSeconds / 60)} 分钟
            </div>
          </div>
        </div>

        {/* Clean SVG 7-day bar chart */}
        <div className="w-full h-40">
          <svg viewBox="0 0 350 120" className="w-full h-full overflow-visible">
            <line
              x1="0"
              y1="95"
              x2="350"
              y2="95"
              stroke="rgba(255,255,255,0.06)"
              strokeWidth="1"
            />
            {flow7Days.map((d, i) => {
              const barW = 24;
              const x = 14 + i * 50;
              const barH = d.minutes > 0 ? Math.max(8, (d.minutes / maxFlowMinutes) * 72) : 3;
              const y = 95 - barH;
              const isToday = d.day === todayKey;
              return (
                <g key={d.day}>
                  <rect
                    x={x}
                    y={y}
                    width={barW}
                    height={barH}
                    rx={6}
                    fill={
                      d.minutes > 0
                        ? isToday
                          ? '#7BA693'
                          : 'rgba(123, 166, 147, 0.45)'
                        : 'rgba(255, 255, 255, 0.06)'
                    }
                  />
                  {d.minutes > 0 && (
                    <text
                      x={x + barW / 2}
                      y={y - 6}
                      textAnchor="middle"
                      fill="#9AA3AE"
                      fontSize="10"
                    >
                      {d.minutes}m
                    </text>
                  )}
                  <text
                    x={x + barW / 2}
                    y={112}
                    textAnchor="middle"
                    fill={isToday ? '#E4E7EC' : '#66707D'}
                    fontSize="10"
                  >
                    {d.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </section>

      {/* 3. Focus Gym Bests & 7-Day Trend */}
      <section className="rounded-2xl bg-[#1B1F24] border border-white/[0.06] p-5 sm:p-6 space-y-5">
        <div className="flex items-center gap-2">
          <Trophy className="w-4 h-4 text-[#D4A373]" />
          <h2 className="text-base font-medium text-[#E4E7EC]">大脑热身最佳记录与趋势</h2>
        </div>

        {/* Best scores summary grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          <div className="rounded-xl bg-[#121417]/80 border border-white/[0.04] p-3">
            <div className="text-[11px] text-[#66707D]">舒尔特方格最佳</div>
            <div className="text-xs text-[#E4E7EC] mt-1.5 space-y-0.5 tabular-nums">
              <div>3×3：{state.bests.schulte['3'] != null ? `${state.bests.schulte['3'].toFixed(1)}s` : '—'}</div>
              <div>4×4：{state.bests.schulte['4'] != null ? `${state.bests.schulte['4'].toFixed(1)}s` : '—'}</div>
              <div>5×5：{state.bests.schulte['5'] != null ? `${state.bests.schulte['5'].toFixed(1)}s` : '—'}</div>
            </div>
          </div>

          <div className="rounded-xl bg-[#121417]/80 border border-white/[0.04] p-3">
            <div className="text-[11px] text-[#66707D]">抗干扰箭阵</div>
            <div className="text-xs text-[#E4E7EC] mt-1.5 space-y-0.5 tabular-nums">
              <div>最佳准确率：{state.bests.flanker.bestAccuracy > 0 ? `${state.bests.flanker.bestAccuracy}%` : '—'}</div>
              <div>最快均时：{state.bests.flanker.bestReactionMs != null ? `${state.bests.flanker.bestReactionMs}ms` : '—'}</div>
            </div>
          </div>

          <div className="rounded-xl bg-[#121417]/80 border border-white/[0.04] p-3">
            <div className="text-[11px] text-[#66707D]">记忆扩容 / 微光锚点</div>
            <div className="text-xs text-[#E4E7EC] mt-1.5 space-y-0.5 tabular-nums">
              <div>1-Back：{state.bests.nback['1'] != null ? `${state.bests.nback['1']}%` : '—'}</div>
              <div>2-Back：{state.bests.nback['2'] != null ? `${state.bests.nback['2']}%` : '—'}</div>
              <div>锚点凝视：{state.bests.anchor.completedCount} 次</div>
            </div>
          </div>

          <div className="col-span-2 sm:col-span-3 rounded-xl bg-[#121417]/80 border border-white/[0.04] p-3">
            <div className="text-[11px] text-[#D4A373] mb-1.5">静心数独各难度最佳用时</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-[#E4E7EC] tabular-nums">
              {(['easy', 'medium', 'hard', 'expert'] as const).map((diff) => (
                <div key={diff} className="flex items-center justify-between bg-[#1B1F24]/70 rounded-lg px-2.5 py-1.5">
                  <span className="text-[#9AA3AE]">{DIFFICULTY_META[diff].label}</span>
                  <span>
                    {state.bests.sudoku[diff] != null
                      ? formatDuration(state.bests.sudoku[diff]!)
                      : '—'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 7-day trend switcher */}
        <div>
          <div className="flex items-center gap-1.5 flex-wrap mb-3">
            {(
              [
                { id: 'schulte', label: '舒尔特(秒)' },
                { id: 'flanker', label: '箭阵(%)' },
                { id: 'nback', label: 'N-Back(%)' },
                { id: 'anchor', label: '锚点(次)' },
                { id: 'sudoku', label: '数独(秒)' },
              ] as { id: GameId; label: string }[]
            ).map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setSelectedTrendGame(g.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] transition-colors cursor-pointer ${
                  selectedTrendGame === g.id
                    ? 'bg-[#D4A373]/18 text-[#D4A373] border border-[#D4A373]/35'
                    : 'bg-[#121417] text-[#9AA3AE] border border-white/[0.05] hover:text-[#E4E7EC]'
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>

          <div className="w-full h-32">
            <svg viewBox="0 0 350 105" className="w-full h-full overflow-visible">
              <line
                x1="0"
                y1="82"
                x2="350"
                y2="82"
                stroke="rgba(255,255,255,0.06)"
                strokeWidth="1"
              />
              {gameTrend7Days.map((pt, i) => {
                const x = 25 + i * 50;
                const val = pt.value;
                const y = val != null ? 80 - (val / maxTrendVal) * 60 : 82;
                return (
                  <g key={pt.day}>
                    {val != null ? (
                      <>
                        <circle cx={x} cy={y} r={4.5} fill="#D4A373" />
                        <text
                          x={x}
                          y={y - 9}
                          textAnchor="middle"
                          fill="#D4A373"
                          fontSize="9.5"
                        >
                          {val}
                        </text>
                      </>
                    ) : (
                      <circle cx={x} cy={82} r={2} fill="rgba(255,255,255,0.14)" />
                    )}
                    <text
                      x={x}
                      y={98}
                      textAnchor="middle"
                      fill="#66707D"
                      fontSize="10"
                    >
                      {pt.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      </section>

      {/* 4. Archived Thoughts (Brain Dump + Blackhole) */}
      <section className="rounded-2xl bg-[#1B1F24] border border-white/[0.06] p-5 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Archive className="w-4 h-4 text-[#D4A373]" />
            <h2 className="text-base font-medium text-[#E4E7EC]">
              封存的杂念清单（{state.thoughts.length}）
            </h2>
          </div>
          {state.thoughts.length > 0 && (
            <button
              type="button"
              onClick={() => {
                audioEngine.playWoodTap(0.88);
                onClearThoughts();
              }}
              className="inline-flex items-center gap-1 text-xs text-[#66707D] hover:text-[#D4A373] transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              清空全部
            </button>
          )}
        </div>

        {state.thoughts.length === 0 ? (
          <div className="rounded-xl bg-[#121417]/60 border border-white/[0.04] py-8 text-center text-xs text-[#66707D]">
            暂无封存杂念。在「心流舱」倾倒脑雾或按 Alt+K 吸入的念头会安静地保存在这里。
          </div>
        ) : (
          <ul className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {state.thoughts.map((item) => (
              <li
                key={item.id}
                className="group rounded-xl bg-[#121417]/80 border border-white/[0.05] px-3.5 py-2.5 flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm text-[#E4E7EC] break-words leading-relaxed">
                    {item.text}
                  </p>
                  <div className="flex items-center gap-2 mt-1 text-[11px] text-[#66707D]">
                    <span
                      className={
                        item.source === 'blackhole' ? 'text-[#D4A373]/80' : 'text-[#7BA693]/80'
                      }
                    >
                      {item.source === 'blackhole' ? '杂念黑洞' : '学前脑雾'}
                    </span>
                    <span>
                      {new Date(item.createdAt).toLocaleString('zh-CN', {
                        month: 'numeric',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveThought(item.id)}
                  className="p-1.5 rounded-lg text-[#66707D] hover:text-[#E4E7EC] opacity-70 group-hover:opacity-100 transition-opacity cursor-pointer shrink-0"
                  aria-label="删除此条杂念"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
