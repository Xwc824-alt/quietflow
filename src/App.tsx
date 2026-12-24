import React, { useEffect, useState } from 'react';
import type { AppTab, PendingRecovery, QuietFlowState, SudokuDifficulty } from './types';
import { audioEngine } from './utils/audio';
import {
  addFlowSession,
  addThought,
  clearAllThoughts,
  loadState,
  recordGameResult,
  removeThought,
  saveState,
} from './utils/storage';
import { Header } from './components/Header';
import { FocusGym } from './components/FocusGym';
import { FlowSanctuary } from './components/FlowSanctuary';
import { RecoveryStats } from './components/RecoveryStats';

export const App: React.FC = () => {
  const [state, setState] = useState<QuietFlowState>(() => loadState());
  const [activeTab, setActiveTab] = useState<AppTab>('gym');
  const [isInFlow, setIsInFlow] = useState(false);
  const [pendingRecovery, setPendingRecovery] = useState<PendingRecovery | null>(null);

  // Sync mute state to audio engine on mount and updates
  useEffect(() => {
    audioEngine.setMuted(state.muted);
  }, [state.muted]);

  const handleToggleMute = () => {
    setState((prev) => {
      const next = { ...prev, muted: !prev.muted };
      saveState(next);
      audioEngine.setMuted(next.muted);
      if (!next.muted) {
        audioEngine.playWoodTap(1.0);
      }
      return next;
    });
  };

  const handleEnterFlow = () => {
    audioEngine.playWaterDrop(true);
    setActiveTab('flow');
  };

  const handleAddThought = (text: string, source: 'brain-dump' | 'blackhole') => {
    setState((prev) => addThought(prev, text, source));
  };

  const handleExitFlow = ({
    goal,
    durationSeconds,
  }: {
    goal: string;
    durationSeconds: number;
  }) => {
    setState((prev) => addFlowSession(prev, goal, durationSeconds));
    const suggestedMinutes = Math.max(1, Math.round(durationSeconds / 60 / 5));
    setPendingRecovery({
      goal,
      durationSeconds,
      suggestedMinutes,
      autoStart: true,
    });
    setActiveTab('recovery');
  };

  return (
    <div className="min-h-screen bg-[#121417] text-[#E4E7EC] flex flex-col">
      <Header
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        muted={state.muted}
        onToggleMute={handleToggleMute}
        isInFlow={isInFlow}
      />

      <main className="flex-1 w-full max-w-3xl mx-auto px-4 py-6 sm:py-8">
        {activeTab === 'gym' && (
          <FocusGym
            bests={state.bests}
            onRecordSchulte={({ size, durationSeconds, accuracy }) =>
              setState((prev) =>
                recordGameResult(
                  prev,
                  {
                    game: 'schulte',
                    durationSeconds,
                    accuracy,
                    detail: `${size}x${size}`,
                  },
                  { schulteSize: size }
                )
              )
            }
            onRecordFlanker={({ accuracy, avgReactionMs }) =>
              setState((prev) =>
                recordGameResult(prev, {
                  game: 'flanker',
                  accuracy,
                  avgReactionMs,
                })
              )
            }
            onRecordNBack={({ nLevel, accuracy }) =>
              setState((prev) =>
                recordGameResult(
                  prev,
                  {
                    game: 'nback',
                    accuracy,
                    detail: `${nLevel}-Back`,
                  },
                  { nbackLevel: nLevel }
                )
              )
            }
            onRecordAnchor={() =>
              setState((prev) =>
                recordGameResult(prev, {
                  game: 'anchor',
                  durationSeconds: 60,
                })
              )
            }
            onRecordSudoku={({
              difficulty,
              durationSeconds,
              isDaily,
              dateKey,
            }: {
              difficulty: SudokuDifficulty;
              durationSeconds: number;
              isDaily: boolean;
              dateKey: string;
            }) =>
              setState((prev) =>
                recordGameResult(
                  prev,
                  {
                    game: 'sudoku',
                    durationSeconds,
                    detail: isDaily ? 'daily' : difficulty,
                  },
                  {
                    sudokuDifficulty: difficulty,
                    sudokuDailyDateKey: isDaily ? dateKey : undefined,
                  }
                )
              )
            }
            onEnterFlow={handleEnterFlow}
          />
        )}

        {activeTab === 'flow' && (
          <FlowSanctuary
            isInFlow={isInFlow}
            onFlowStateChange={setIsInFlow}
            onAddThought={handleAddThought}
            onExitFlow={handleExitFlow}
            muted={state.muted}
          />
        )}

        {activeTab === 'recovery' && (
          <RecoveryStats
            state={state}
            pendingRecovery={pendingRecovery}
            onDismissRecovery={() => setPendingRecovery(null)}
            onRemoveThought={(id) => setState((prev) => removeThought(prev, id))}
            onClearThoughts={() => setState((prev) => clearAllThoughts(prev))}
          />
        )}
      </main>
    </div>
  );
};

export default App;
