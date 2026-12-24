import React, { useState } from 'react';
import {
  ArrowLeftRight,
  Brain,
  Calendar,
  Eye,
  Grid3x3,
  Hash,
  Sparkles,
} from 'lucide-react';
import type { GameBests, GameId, SudokuDifficulty } from '../types';
import { audioEngine } from '../utils/audio';
import { formatDuration, getTodayKey } from '../utils/storage';
import { SchulteGrid } from './games/SchulteGrid';
import { FlankerTask } from './games/FlankerTask';
import { PositionNBack } from './games/PositionNBack';
import { VisualAnchor } from './games/VisualAnchor';
import { ZenSudoku } from './games/ZenSudoku';

interface FocusGymProps {
  bests: GameBests;
  onRecordSchulte: (res: { size: '3' | '4' | '5'; durationSeconds: number; accuracy: number }) => void;
  onRecordFlanker: (res: { accuracy: number; avgReactionMs: number }) => void;
  onRecordNBack: (res: { nLevel: '1' | '2'; accuracy: number }) => void;
  onRecordAnchor: () => void;
  onRecordSudoku: (res: {
    difficulty: SudokuDifficulty;
    durationSeconds: number;
    isDaily: boolean;
    dateKey: string;
  }) => void;
  onEnterFlow: () => void;
}

export const FocusGym: React.FC<FocusGymProps> = ({
  bests,
  onRecordSchulte,
  onRecordFlanker,
  onRecordNBack,
  onRecordAnchor,
  onRecordSudoku,
  onEnterFlow,
}) => {
  const [activeGame, setActiveGame] = useState<GameId | null>(null);
  const todayKey = getTodayKey();
  const dailyDone = bests.sudokuDailyCompleted.includes(todayKey);

  if (activeGame === 'schulte') {
    return (
      <SchulteGrid
        bestTimes={bests.schulte}
        onComplete={onRecordSchulte}
        onEnterFlow={onEnterFlow}
        onBack={() => setActiveGame(null)}
      />
    );
  }
  if (activeGame === 'flanker') {
    return (
      <FlankerTask
        bestAccuracy={bests.flanker.bestAccuracy}
        bestReactionMs={bests.flanker.bestReactionMs}
        onComplete={onRecordFlanker}
        onEnterFlow={onEnterFlow}
        onBack={() => setActiveGame(null)}
      />
    );
  }
  if (activeGame === 'nback') {
    return (
      <PositionNBack
        bestAccuracies={bests.nback}
        onComplete={onRecordNBack}
        onEnterFlow={onEnterFlow}
        onBack={() => setActiveGame(null)}
      />
    );
  }
  if (activeGame === 'anchor') {
    return (
      <VisualAnchor
        completedCount={bests.anchor.completedCount}
        onComplete={onRecordAnchor}
        onEnterFlow={onEnterFlow}
        onBack={() => setActiveGame(null)}
      />
    );
  }
  if (activeGame === 'sudoku') {
    return (
      <ZenSudoku
        bestTimes={bests.sudoku}
        dailyCompletedDates={bests.sudokuDailyCompleted}
        onComplete={onRecordSudoku}
        onEnterFlow={onEnterFlow}
        onBack={() => setActiveGame(null)}
      />
    );
  }

  const cards: {
    id: GameId;
    title: string;
    subtitle: string;
    duration: string;
    metric: string;
    icon: React.ReactNode;
    accent?: 'sage' | 'amber';
    badge?: string;
  }[] = [
    {
      id: 'schulte',
      title: '舒尔特方格',
      subtitle: '视觉广度与抗环境微扰训练，支持 3×3 / 4×4 / 5×5',
      duration: '约 30-60 秒',
      metric:
        bests.schulte['4'] != null
          ? `4×4 最佳 ${bests.schulte['4'].toFixed(1)}s`
          : bests.schulte['3'] != null
            ? `3×3 最佳 ${bests.schulte['3'].toFixed(1)}s`
            : '尚未记录',
      icon: <Grid3x3 className="w-5 h-5" />,
    },
    {
      id: 'flanker',
      title: '抗干扰箭阵',
      subtitle: '20 题中心箭头识别，锻炼屏蔽周围无关刺激的能力',
      duration: '约 40 秒',
      metric:
        bests.flanker.bestAccuracy > 0
          ? `最佳 ${bests.flanker.bestAccuracy}% · ${bests.flanker.bestReactionMs ?? '—'}ms`
          : '尚未记录',
      icon: <ArrowLeftRight className="w-5 h-5" />,
    },
    {
      id: 'nback',
      title: '记忆扩容',
      subtitle: '3×3 空间位置 1-Back / 2-Back，温和激活工作记忆',
      duration: '约 45 秒',
      metric:
        bests.nback['2'] != null
          ? `2-Back 最佳 ${bests.nback['2']}%`
          : bests.nback['1'] != null
            ? `1-Back 最佳 ${bests.nback['1']}%`
            : '尚未记录',
      icon: <Brain className="w-5 h-5" />,
    },
    {
      id: 'anchor',
      title: '60 秒微光锚点',
      subtitle: '全屏暗室凝视柔和光点，快速收拢发散的注意力',
      duration: '60 秒',
      metric: `已完成 ${bests.anchor.completedCount} 次`,
      icon: <Eye className="w-5 h-5" />,
    },
    {
      id: 'sudoku',
      title: '静心数独',
      subtitle: '4 档唯一解无限题库与每日一题，支持笔记、温和提示与自动存档',
      duration: '自由节奏',
      metric:
        bests.sudoku.medium != null
          ? `标准最佳 ${formatDuration(bests.sudoku.medium)}`
          : bests.sudoku.easy != null
            ? `入门最佳 ${formatDuration(bests.sudoku.easy)}`
            : '无限离线题库',
      icon: <Hash className="w-5 h-5" />,
      accent: 'amber',
      badge: dailyDone ? '今日已完成' : '含今日一题',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Intro banner */}
      <div className="rounded-2xl bg-[#1B1F24] border border-white/[0.06] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs text-[#7BA693] mb-1">
            <Sparkles className="w-3.5 h-3.5" />
            低刺激认知热身
          </div>
          <h1 className="text-xl font-medium text-[#E4E7EC]">大脑热身馆</h1>
          <p className="text-xs sm:text-sm text-[#9AA3AE] mt-1">
            无需急于投入高难度任务，先用 1 分钟温和唤醒专注通道，再顺滑滑入心流。
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            audioEngine.playWaterDrop(false);
            onEnterFlow();
          }}
          className="px-4 py-2.5 rounded-xl bg-[#7BA693]/15 border border-[#7BA693]/35 text-[#7BA693] hover:bg-[#7BA693]/25 text-xs sm:text-sm font-medium transition-colors shrink-0 cursor-pointer"
        >
          跳过热身，直接进入心流 →
        </button>
      </div>

      {/* 5 Game Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        {cards.map((card) => {
          const isSudoku = card.id === 'sudoku';
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => {
                audioEngine.playWoodTap(1.0);
                setActiveGame(card.id);
              }}
              className={`group text-left rounded-2xl bg-[#1B1F24] border border-white/[0.06] hover:border-[#7BA693]/35 hover:bg-[#20252C] p-5 transition-all duration-200 cursor-pointer flex flex-col justify-between ${
                isSudoku ? 'sm:col-span-2' : ''
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                      card.accent === 'amber'
                        ? 'bg-[#D4A373]/15 text-[#D4A373]'
                        : 'bg-[#7BA693]/15 text-[#7BA693]'
                    }`}
                  >
                    {card.icon}
                  </div>
                  <div className="flex items-center gap-2">
                    {card.badge && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] bg-[#D4A373]/12 text-[#D4A373] border border-[#D4A373]/25">
                        <Calendar className="w-3 h-3" />
                        {card.badge}
                      </span>
                    )}
                    <span className="text-[11px] text-[#66707D] px-2.5 py-1 rounded-full bg-[#121417]">
                      {card.duration}
                    </span>
                  </div>
                </div>

                <h3 className="text-base font-medium text-[#E4E7EC] group-hover:text-[#9BC3B1] transition-colors">
                  {card.title}
                </h3>
                <p className="text-xs text-[#9AA3AE] mt-1 leading-relaxed">
                  {card.subtitle}
                </p>
              </div>

              <div className="flex items-center justify-between mt-4 pt-3 border-t border-white/[0.05] text-xs">
                <span className="text-[#66707D]">{card.metric}</span>
                <span className="text-[#7BA693] opacity-80 group-hover:opacity-100">
                  开始 →
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
