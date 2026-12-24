import React from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import type { AppTab } from '../types';
import { audioEngine } from '../utils/audio';

interface HeaderProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  muted: boolean;
  onToggleMute: () => void;
  isInFlow: boolean;
}

const TABS: { id: AppTab; label: string }[] = [
  { id: 'gym', label: '大脑热身' },
  { id: 'flow', label: '心流舱' },
  { id: 'recovery', label: '回血与记录' },
];

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onSelectTab,
  muted,
  onToggleMute,
  isInFlow,
}) => {
  return (
    <header
      className={`sticky top-0 z-30 backdrop-blur-md border-b transition-all duration-500 ${
        isInFlow && activeTab === 'flow'
          ? 'bg-[#121417]/70 border-white/[0.03]'
          : 'bg-[#121417]/88 border-white/[0.06]'
      }`}
    >
      <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
        {/* Brand mark */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-6 h-6 rounded-full bg-[#7BA693]/18 border border-[#7BA693]/40 flex items-center justify-center">
            <div className="w-2 h-2 rounded-full bg-[#7BA693]" />
          </div>
          <span className="text-sm font-medium tracking-wide text-[#E4E7EC] hidden sm:inline">
            QuietFlow
          </span>
          <span className="text-xs text-[#66707D] hidden md:inline">静流舱</span>
        </div>

        {/* Minimalist 3-Tab Navigation */}
        <nav
          className="flex items-center bg-[#1B1F24] p-1 rounded-xl border border-white/[0.05]"
          aria-label="主导航"
        >
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  audioEngine.playWoodTap(0.96);
                  onSelectTab(tab.id);
                }}
                className={`relative px-3 sm:px-4 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-all duration-200 cursor-pointer ${
                  active
                    ? 'bg-[#7BA693]/18 text-[#9BC3B1]'
                    : 'text-[#9AA3AE] hover:text-[#E4E7EC]'
                }`}
              >
                {tab.label}
                {tab.id === 'flow' && isInFlow && (
                  <span className="ml-1.5 inline-block w-1.5 h-1.5 rounded-full bg-[#7BA693] align-middle" />
                )}
              </button>
            );
          })}
        </nav>

        {/* One-click Global Mute */}
        <button
          type="button"
          onClick={onToggleMute}
          className={`p-2 rounded-xl border transition-colors cursor-pointer shrink-0 ${
            muted
              ? 'bg-[#D4A373]/12 border-[#D4A373]/30 text-[#D4A373]'
              : 'bg-[#1B1F24] border-white/[0.06] text-[#9AA3AE] hover:text-[#E4E7EC]'
          }`}
          title={muted ? '已静音（点击开启轻柔音效）' : '点击一键静音'}
          aria-label={muted ? '取消静音' : '一键静音'}
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </div>
    </header>
  );
};
