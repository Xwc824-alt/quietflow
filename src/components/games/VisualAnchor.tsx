import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Pause, Play, RotateCcw, Sparkles, X } from 'lucide-react';
import { audioEngine } from '../../utils/audio';

interface VisualAnchorProps {
  completedCount: number;
  onComplete: () => void;
  onEnterFlow: () => void;
  onBack: () => void;
}

const TOTAL_SECONDS = 60;

export const VisualAnchor: React.FC<VisualAnchorProps> = ({
  completedCount,
  onComplete,
  onEnterFlow,
  onBack,
}) => {
  const [phase, setPhase] = useState<'ready' | 'running' | 'done'>('ready');
  const [paused, setPaused] = useState(false);
  const [hideTimer, setHideTimer] = useState(false);
  const [remaining, setRemaining] = useState(TOTAL_SECONDS);
  const [pos, setPos] = useState({ x: 50, y: 50 });

  const elapsedRef = useRef(0);
  const lastFrameRef = useRef<number | null>(null);
  const completedRef = useRef(false);

  useEffect(() => {
    if (phase !== 'running' || paused) {
      lastFrameRef.current = null;
      return;
    }

    let rafId = 0;
    const tick = (now: number) => {
      if (lastFrameRef.current == null) {
        lastFrameRef.current = now;
      }
      const dt = (now - lastFrameRef.current) / 1000;
      lastFrameRef.current = now;
      elapsedRef.current += dt;

      const t = elapsedRef.current;
      // Smooth, slow Lissajous / figure-8 drift that feels soothing for eyes
      const x = 50 + 30 * Math.sin(t * 0.36);
      const y = 50 + 22 * Math.sin(t * 0.72) * Math.cos(t * 0.14);
      setPos({ x, y });

      const rem = Math.max(0, Math.ceil(TOTAL_SECONDS - t));
      setRemaining(rem);

      if (t >= TOTAL_SECONDS && !completedRef.current) {
        completedRef.current = true;
        audioEngine.playCalmChime();
        setPhase('done');
        onComplete();
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [phase, paused, onComplete]);

  const startAnchor = () => {
    audioEngine.playWaterDrop(false);
    elapsedRef.current = 0;
    completedRef.current = false;
    setRemaining(TOTAL_SECONDS);
    setPaused(false);
    setPos({ x: 50, y: 50 });
    setPhase('running');
  };

  if (phase === 'running') {
    const progress = ((TOTAL_SECONDS - remaining) / TOTAL_SECONDS) * 100;
    return (
      <div className="fixed inset-0 z-50 bg-[#0D0F12] flex flex-col justify-between p-5 sm:p-8 select-none">
        {/* Top subtle controls */}
        <div className="flex items-center justify-between z-10">
          <div className="text-xs text-[#66707D]">
            柔和凝视微光，随其缓慢移动呼吸
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setHideTimer((h) => !h)}
              className="p-2 rounded-xl bg-white/[0.04] text-[#9AA3AE] hover:text-[#E4E7EC] transition-colors cursor-pointer"
              title={hideTimer ? '显示计时' : '隐藏计时'}
            >
              {hideTimer ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="p-2 rounded-xl bg-white/[0.04] text-[#9AA3AE] hover:text-[#E4E7EC] transition-colors cursor-pointer"
              title={paused ? '继续' : '暂停'}
            >
              {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setPhase('ready')}
              className="p-2 rounded-xl bg-white/[0.04] text-[#9AA3AE] hover:text-[#E4E7EC] transition-colors cursor-pointer"
              title="退出"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Floating luminous orb field */}
        <div className="relative flex-1 w-full">
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 transition-opacity duration-700"
            style={{
              left: `${pos.x}%`,
              top: `${pos.y}%`,
              opacity: paused ? 0.35 : 1,
            }}
          >
            {/* Outer soft halo */}
            <div className="w-28 h-28 rounded-full bg-[#7BA693]/14 blur-2xl absolute -inset-9" />
            {/* Mid glow */}
            <div className="w-12 h-12 rounded-full bg-[#7BA693]/28 blur-md absolute -inset-1" />
            {/* Core anchor dot */}
            <div className="relative w-10 h-10 rounded-full bg-gradient-to-br from-[#9BC3B1] to-[#7BA693] shadow-[0_0_32px_rgba(123,166,147,0.45)] flex items-center justify-center">
              <div className="w-3 h-3 rounded-full bg-[#D4A373]/70" />
            </div>
          </div>
        </div>

        {/* Bottom calm progress */}
        <div className="max-w-xs w-full mx-auto text-center z-10">
          {!hideTimer && (
            <div className="text-sm text-[#9AA3AE] tabular-nums mb-2">
              {paused ? '已暂停' : `剩余 ${remaining} 秒`}
            </div>
          )}
          <div className="w-full h-1 rounded-full bg-white/[0.06] overflow-hidden">
            <div
              className="h-full bg-[#7BA693]/60 transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </div>
    );
  }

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
          累计完成：{completedCount} 次
        </span>
      </div>

      <div className="mb-6">
        <h2 className="text-lg font-medium text-[#E4E7EC]">60 秒微光锚点</h2>
        <p className="text-xs text-[#9AA3AE] mt-0.5">
          全屏暗化，跟随柔和移动的光点缓慢凝视 60 秒，让发散的思绪自然收束
        </p>
      </div>

      {phase === 'ready' ? (
        <div className="rounded-2xl bg-[#121417]/80 border border-white/[0.05] p-8 text-center max-w-md mx-auto">
          <div className="relative w-16 h-16 mx-auto mb-5 flex items-center justify-center">
            <div className="absolute inset-0 rounded-full bg-[#7BA693]/20 blur-xl" />
            <div className="w-9 h-9 rounded-full bg-[#7BA693] shadow-[0_0_24px_rgba(123,166,147,0.45)] flex items-center justify-center">
              <div className="w-2.5 h-2.5 rounded-full bg-[#D4A373]/80" />
            </div>
          </div>
          <p className="text-xs text-[#9AA3AE] leading-relaxed mb-6">
            放松肩颈，眼睛柔和跟随光点移动即可。无需用力盯紧，如果走神，温和地把视线带回光点。
          </p>
          <button
            type="button"
            onClick={startAnchor}
            className="px-6 py-3 rounded-xl bg-[#7BA693] text-[#121417] font-medium text-sm hover:bg-[#8AB5A2] transition-colors cursor-pointer"
          >
            进入 60 秒暗室凝视
          </button>
        </div>
      ) : (
        <div className="rounded-2xl bg-[#121417]/80 border border-[#7BA693]/25 p-6 text-center max-w-md mx-auto">
          <div className="w-11 h-11 rounded-full bg-[#7BA693]/15 text-[#7BA693] flex items-center justify-center mx-auto mb-3">
            <Sparkles className="w-5 h-5" />
          </div>
          <h3 className="text-lg font-medium text-[#E4E7EC]">注意力已平稳锚定</h3>
          <p className="text-xs text-[#9AA3AE] mt-1 mb-6">
            60 秒静心凝视已完成，此刻非常适合进入深度心流
          </p>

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
              onClick={startAnchor}
              className="px-4 py-3 rounded-xl bg-[#1B1F24] border border-white/[0.08] text-[#9AA3AE] hover:text-[#E4E7EC] text-sm inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              再凝视一次
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
