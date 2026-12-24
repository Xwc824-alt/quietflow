import React, { useEffect, useRef, useState } from 'react';
import {
  Archive,
  Check,
  ChevronDown,
  ChevronUp,
  Headphones,
  LogOut,
  Pause,
  Play,
  Sparkles,
  Wind,
  X,
} from 'lucide-react';
import { audioEngine, type NoiseChannel } from '../utils/audio';
import { formatDuration } from '../utils/storage';

interface FlowSanctuaryProps {
  isInFlow: boolean;
  onFlowStateChange: (active: boolean) => void;
  onAddThought: (text: string, source: 'brain-dump' | 'blackhole') => void;
  onExitFlow: (result: { goal: string; durationSeconds: number }) => void;
  muted: boolean;
}

const THRESHOLD_SECONDS = 300; // 5 minutes

const NOISE_CHANNELS: {
  id: NoiseChannel;
  name: string;
  desc: string;
}[] = [
  { id: 'brown', name: '棕噪音', desc: '低沉柔和，屏蔽环境突发声' },
  { id: 'pink', name: '粉噪音', desc: '温润平衡，似远方微雨' },
  { id: 'ambient', name: '低频底噪', desc: '轻柔空气感，缓冲寂静压迫' },
];

export const FlowSanctuary: React.FC<FlowSanctuaryProps> = ({
  isInFlow,
  onFlowStateChange,
  onAddThought,
  onExitFlow,
  muted,
}) => {
  // Brain dump state
  const [dumpText, setDumpText] = useState('');
  const [dumpCollapsed, setDumpCollapsed] = useState(false);
  const [dumpSealedCount, setDumpSealedCount] = useState(0);

  // Single-task goal
  const [goal, setGoal] = useState('');

  // Flowtime timer
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [paused, setPaused] = useState(false);
  const [showThresholdGlow, setShowThresholdGlow] = useState(false);
  const thresholdTriggeredRef = useRef(false);

  // Acoustic shield volumes
  const [volumes, setVolumes] = useState<Record<NoiseChannel, number>>(() =>
    audioEngine.getNoiseVolumes()
  );
  const [showShieldPanel, setShowShieldPanel] = useState(true);

  // Thought Blackhole modal (Alt + K)
  const [blackholeOpen, setBlackholeOpen] = useState(false);
  const [blackholeInput, setBlackholeInput] = useState('');
  const [blackholeSavedToast, setBlackholeSavedToast] = useState(false);
  const blackholeRef = useRef<HTMLInputElement | null>(null);

  // Flowtime upward ticking
  useEffect(() => {
    if (!isInFlow || paused) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => {
        const next = prev + 1;
        if (next === THRESHOLD_SECONDS && !thresholdTriggeredRef.current) {
          thresholdTriggeredRef.current = true;
          setShowThresholdGlow(true);
          audioEngine.playCalmChime();
          window.setTimeout(() => setShowThresholdGlow(false), 5800);
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isInFlow, paused]);

  // Global Alt + K shortcut for Thought Blackhole during Flow
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && (e.key.toLowerCase() === 'k' || e.code === 'KeyK')) {
        if (!isInFlow) return;
        e.preventDefault();
        setBlackholeOpen((open) => !open);
      } else if (e.key === 'Escape' && blackholeOpen) {
        setBlackholeOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isInFlow, blackholeOpen]);

  useEffect(() => {
    if (blackholeOpen) {
      window.setTimeout(() => blackholeRef.current?.focus(), 40);
    }
  }, [blackholeOpen]);

  const handleSealBrainDump = () => {
    const lines = dumpText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length > 0) {
      lines.forEach((line) => onAddThought(line, 'brain-dump'));
      setDumpSealedCount((c) => c + lines.length);
      setDumpText('');
      audioEngine.playWaterDrop(false);
    }
    setDumpCollapsed(true);
  };

  const handleVolumeChange = (ch: NoiseChannel, val: number) => {
    setVolumes((prev) => ({ ...prev, [ch]: val }));
    audioEngine.setNoiseVolume(ch, val);
  };

  const handleStartFlow = () => {
    audioEngine.playWaterDrop(true);
    setElapsedSeconds(0);
    setPaused(false);
    thresholdTriggeredRef.current = false;
    setShowThresholdGlow(false);
    setShowShieldPanel(false);
    onFlowStateChange(true);
  };

  const handleExitFlow = () => {
    audioEngine.playCalmChime();
    audioEngine.stopAllNoise();
    setVolumes({ brown: 0, pink: 0, ambient: 0 });
    onFlowStateChange(false);
    setBlackholeOpen(false);
    const finalSecs = elapsedSeconds;
    const finalGoal = goal.trim() || '静心专注';
    setElapsedSeconds(0);
    setPaused(false);
    onExitFlow({ goal: finalGoal, durationSeconds: finalSecs });
  };

  const handleBlackholeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = blackholeInput.trim();
    if (!trimmed) return;
    onAddThought(trimmed, 'blackhole');
    setBlackholeInput('');
    setBlackholeOpen(false);
    audioEngine.playWaterDrop(false);
    setBlackholeSavedToast(true);
    window.setTimeout(() => setBlackholeSavedToast(false), 2200);
  };

  const anyNoiseActive = volumes.brown > 0 || volumes.pink > 0 || volumes.ambient > 0;

  return (
    <div className="space-y-5">
      {/* 5-minute gentle screen-edge threshold vignette */}
      {showThresholdGlow && (
        <div
          className="qf-threshold-glow pointer-events-none fixed inset-0 z-40"
          style={{
            boxShadow: 'inset 0 0 90px 14px rgba(123, 166, 147, 0.28)',
          }}
        >
          <div className="fixed top-20 left-1/2 -translate-x-1/2 px-4 py-2 rounded-full bg-[#1B1F24]/95 border border-[#7BA693]/40 text-xs text-[#9BC3B1] shadow-lg flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-[#7BA693]" />
            已跨过 5 分钟启动门槛，保持当下节奏即可
          </div>
        </div>
      )}

      {/* PRE-FLOW SETUP VIEW */}
      {!isInFlow ? (
        <>
          {/* 1. Brain Dump (学前 30 秒脑雾倾倒) */}
          <div className="rounded-2xl bg-[#1B1F24] border border-white/[0.06] overflow-hidden transition-all">
            <button
              type="button"
              onClick={() => setDumpCollapsed((c) => !c)}
              className="w-full px-5 py-4 flex items-center justify-between text-left cursor-pointer hover:bg-white/[0.02] transition-colors"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#D4A373]/14 text-[#D4A373] flex items-center justify-center">
                  <Archive className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-medium text-[#E4E7EC]">
                    学前 30 秒「脑雾倾倒」
                    {dumpSealedCount > 0 && (
                      <span className="ml-2 text-[11px] font-normal text-[#7BA693]">
                        已封存 {dumpSealedCount} 条
                      </span>
                    )}
                  </h2>
                  <p className="text-xs text-[#66707D]">
                    把脑中盘旋的杂念写下封存，释放大脑内存（可选）
                  </p>
                </div>
              </div>
              {dumpCollapsed ? (
                <ChevronDown className="w-4 h-4 text-[#66707D]" />
              ) : (
                <ChevronUp className="w-4 h-4 text-[#66707D]" />
              )}
            </button>

            {!dumpCollapsed && (
              <div className="px-5 pb-5 pt-1 border-t border-white/[0.04]">
                <textarea
                  value={dumpText}
                  onChange={(e) => setDumpText(e.target.value)}
                  rows={3}
                  placeholder="此刻脑海里有什么还没处理的小事、情绪或念头？每行一条，写完点击封存..."
                  className="w-full rounded-xl bg-[#121417] border border-white/[0.07] focus:border-[#7BA693]/45 focus:outline-none px-3.5 py-3 text-sm text-[#E4E7EC] placeholder:text-[#555E6A] resize-none leading-relaxed"
                />
                <div className="flex items-center justify-between mt-3">
                  <span className="text-[11px] text-[#66707D]">
                    封存后可在「回血与记录」中随时回看
                  </span>
                  <button
                    type="button"
                    onClick={handleSealBrainDump}
                    className="px-4 py-2 rounded-xl bg-[#D4A373]/18 border border-[#D4A373]/35 text-[#D4A373] hover:bg-[#D4A373]/28 text-xs font-medium transition-colors cursor-pointer"
                  >
                    封存并收起
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 2. Single-Task Tunnel Vision Goal */}
          <div className="rounded-2xl bg-[#1B1F24] border border-white/[0.06] p-5 sm:p-6">
            <div className="flex items-center gap-2 text-xs text-[#7BA693] mb-2">
              <Sparkles className="w-3.5 h-3.5" />
              单任务隧道视野
            </div>
            <label
              htmlFor="single-goal-input"
              className="block text-base font-medium text-[#E4E7EC] mb-1"
            >
              本次唯一最小目标
            </label>
            <p className="text-xs text-[#9AA3AE] mb-4">
              只定一个清晰、微小、低阻力的起点，开始后将自动隐藏其余无关元素。
            </p>
            <input
              id="single-goal-input"
              type="text"
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleStartFlow();
              }}
              placeholder="例如：看完第 3 节推导 / 写完第一段大纲"
              className="w-full rounded-xl bg-[#121417] border border-white/[0.08] focus:border-[#7BA693]/50 focus:outline-none px-4 py-3.5 text-sm sm:text-base text-[#E4E7EC] placeholder:text-[#555E6A]"
            />

            <button
              type="button"
              onClick={handleStartFlow}
              className="mt-5 w-full py-3.5 rounded-xl bg-[#7BA693] text-[#121417] font-medium text-sm sm:text-base hover:bg-[#8AB5A2] transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              进入心流舱（正向弹性计时）
            </button>
          </div>

          {/* 3. Acoustic Shield Controls */}
          <div className="rounded-2xl bg-[#1B1F24] border border-white/[0.06] p-5 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#7BA693]/14 text-[#7BA693] flex items-center justify-center">
                  <Headphones className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-medium text-[#E4E7EC]">声学盾牌</h3>
                  <p className="text-xs text-[#66707D]">
                    实时合成柔和白噪，可自由混合三轨音量
                    {muted ? '（当前全局已静音）' : ''}
                  </p>
                </div>
              </div>
              {anyNoiseActive && (
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.stopAllNoise();
                    setVolumes({ brown: 0, pink: 0, ambient: 0 });
                  }}
                  className="text-xs text-[#9AA3AE] hover:text-[#E4E7EC] transition-colors cursor-pointer"
                >
                  全部静音
                </button>
              )}
            </div>

            <div className="space-y-4">
              {NOISE_CHANNELS.map((ch) => (
                <div key={ch.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <div>
                      <span className="text-[#E4E7EC] font-medium">{ch.name}</span>
                      <span className="text-[#66707D] ml-2">{ch.desc}</span>
                    </div>
                    <span className="text-[#7BA693] tabular-nums w-9 text-right">
                      {Math.round(volumes[ch.id] * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={volumes[ch.id]}
                    onChange={(e) => handleVolumeChange(ch.id, Number(e.target.value))}
                    className="qf-slider w-full"
                    aria-label={`${ch.name}音量`}
                  />
                </div>
              ))}
            </div>
          </div>
        </>
      ) : (
        /* TUNNEL VISION ACTIVE FLOW VIEW */
        <div className="min-h-[68vh] flex flex-col items-center justify-between py-6 sm:py-10">
          {/* Top single goal */}
          <div className="text-center max-w-lg px-4">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#7BA693]/12 border border-[#7BA693]/25 text-[11px] text-[#7BA693] mb-3">
              <span className="w-1.5 h-1.5 rounded-full bg-[#7BA693]" />
              {elapsedSeconds >= THRESHOLD_SECONDS ? '心流已稳定展开' : '正在温和进入心流'}
            </div>
            <h1 className="text-xl sm:text-2xl font-medium text-[#E4E7EC] leading-snug">
              {goal.trim() || '静心专注当下'}
            </h1>
          </div>

          {/* Center Flowtime upward timer */}
          <div className="my-10 flex flex-col items-center">
            <div className="relative w-56 h-56 sm:w-64 sm:h-64 rounded-full bg-[#1B1F24]/90 border border-white/[0.06] flex flex-col items-center justify-center shadow-[0_0_60px_rgba(123,166,147,0.06)]">
              <div className="text-[11px] text-[#66707D] tracking-widest uppercase mb-2">
                {paused ? '已暂停' : 'FLOWTIME'}
              </div>
              <div className="text-4xl sm:text-5xl font-light text-[#E4E7EC] tabular-nums tracking-wider">
                {formatDuration(elapsedSeconds)}
              </div>
              <div className="text-xs text-[#66707D] mt-3">
                {elapsedSeconds < THRESHOLD_SECONDS
                  ? `距 5 分钟启动门槛还有 ${formatDuration(THRESHOLD_SECONDS - elapsedSeconds)}`
                  : '无打断自由延伸中'}
              </div>
            </div>

            {blackholeSavedToast && (
              <div className="mt-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#7BA693]/15 text-[#9BC3B1] text-xs">
                <Check className="w-3.5 h-3.5" />
                杂念已吸入黑洞，继续当下
              </div>
            )}
          </div>

          {/* Minimal Bottom Controls */}
          <div className="w-full max-w-md space-y-4">
            <div className="flex items-center justify-center gap-2.5 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  audioEngine.playWoodTap(0.95);
                  setPaused((p) => !p);
                }}
                className="px-4 py-2.5 rounded-xl bg-[#1B1F24] border border-white/[0.08] text-sm text-[#E4E7EC] hover:bg-[#22272E] inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                {paused ? <Play className="w-4 h-4 text-[#7BA693]" /> : <Pause className="w-4 h-4 text-[#9AA3AE]" />}
                {paused ? '继续' : '暂停'}
              </button>

              <button
                type="button"
                onClick={() => {
                  audioEngine.playWoodTap(1.0);
                  setBlackholeOpen(true);
                }}
                className="px-4 py-2.5 rounded-xl bg-[#1B1F24] border border-white/[0.08] text-sm text-[#D4A373] hover:bg-[#22272E] inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Wind className="w-4 h-4" />
                杂念黑洞
                <kbd className="hidden sm:inline text-[10px] px-1.5 py-0.5 rounded bg-[#121417] text-[#66707D]">
                  Alt+K
                </kbd>
              </button>

              <button
                type="button"
                onClick={() => setShowShieldPanel((s) => !s)}
                className={`px-3.5 py-2.5 rounded-xl border text-sm inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  anyNoiseActive
                    ? 'bg-[#7BA693]/15 border-[#7BA693]/35 text-[#9BC3B1]'
                    : 'bg-[#1B1F24] border-white/[0.08] text-[#9AA3AE] hover:text-[#E4E7EC]'
                }`}
              >
                <Headphones className="w-4 h-4" />
                声盾
              </button>
            </div>

            {/* Collapsible Acoustic Shield during flow */}
            {showShieldPanel && (
              <div className="rounded-2xl bg-[#1B1F24] border border-white/[0.06] p-4 space-y-3">
                {NOISE_CHANNELS.map((ch) => (
                  <div key={ch.id} className="flex items-center gap-3">
                    <span className="text-xs text-[#9AA3AE] w-14 shrink-0">{ch.name}</span>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.01}
                      value={volumes[ch.id]}
                      onChange={(e) => handleVolumeChange(ch.id, Number(e.target.value))}
                      className="qf-slider flex-1"
                      aria-label={`${ch.name}音量`}
                    />
                    <span className="text-[11px] text-[#7BA693] tabular-nums w-8 text-right">
                      {Math.round(volumes[ch.id] * 100)}%
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="text-center pt-2">
              <button
                type="button"
                onClick={handleExitFlow}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs text-[#9AA3AE] hover:text-[#E4E7EC] hover:bg-white/[0.04] transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                退出心流并进入神经回血
              </button>
            </div>
          </div>
        </div>
      )}

      {/* THOUGHT BLACKHOLE MODAL */}
      {blackholeOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setBlackholeOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#1B1F24] border border-white/[0.1] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 text-sm font-medium text-[#E4E7EC]">
                <Wind className="w-4 h-4 text-[#D4A373]" />
                杂念黑洞
              </div>
              <button
                type="button"
                onClick={() => setBlackholeOpen(false)}
                className="p-1 rounded-lg text-[#66707D] hover:text-[#E4E7EC] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#9AA3AE] mb-3">
              不打断当前计时，敲下突然冒出的念头按回车即可暂存至后台。
            </p>
            <form onSubmit={handleBlackholeSubmit} className="flex gap-2">
              <input
                ref={blackholeRef}
                type="text"
                value={blackholeInput}
                onChange={(e) => setBlackholeInput(e.target.value)}
                placeholder="例如：晚点记得回复那封邮件..."
                className="flex-1 rounded-xl bg-[#121417] border border-white/[0.08] focus:border-[#D4A373]/50 focus:outline-none px-3.5 py-2.5 text-sm text-[#E4E7EC] placeholder:text-[#555E6A]"
              />
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-[#D4A373]/20 border border-[#D4A373]/40 text-[#D4A373] hover:bg-[#D4A373]/30 text-sm font-medium transition-colors cursor-pointer shrink-0"
              >
                吸入
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
