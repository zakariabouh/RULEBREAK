import { useCallback, useEffect, useMemo, useState } from 'react';
import { Volume2, VolumeX, Play, Grid, HelpCircle, Sliders } from 'lucide-react';
import { GameViewport, HudSnapshot } from './components/GameViewport';
import { GameHud } from './components/GameHud';
import {
  HowToPlayModal,
  LevelSelectModal,
  PauseModal,
  SettingsModal,
  VictoryModal,
} from './components/Modals';
import { TitleEmblem } from './components/TitleEmblem';
import { SoundEngine } from './game/audio';
import { getLevelById } from './game/levels';
import {
  DEFAULT_SAVE,
  loadSaveData,
  recordLevelCompletion,
  writeSaveData,
} from './game/progression';
import { GameScreenState, SaveData } from './game/types';

type ActiveModal = 'none' | 'levels' | 'howto' | 'settings';

export default function App() {
  const initialAutostart = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  }, []);

  const initialLevelFromQuery = useMemo(() => {
    if (typeof window === 'undefined') return null;
    const raw = new URLSearchParams(window.location.search).get('level');
    if (!raw) return null;
    const n = Number(raw);
    return Number.isInteger(n) && n >= 1 && n <= 15 ? n : null;
  }, []);

  const [saveData, setSaveData] = useState<SaveData>(() => loadSaveData());
  const [screenState, setScreenState] = useState<GameScreenState>(
    initialAutostart ? 'playing' : 'title'
  );
  const [currentLevelId, setCurrentLevelId] = useState<number>(() => {
    if (initialLevelFromQuery) return initialLevelFromQuery;
    const s = loadSaveData();
    return Math.min(15, s.highestUnlockedLevel);
  });
  const [restartNonce, setRestartNonce] = useState(0);
  const [activeModal, setActiveModal] = useState<ActiveModal>('none');
  const [webglError, setWebglError] = useState<string | null>(null);
  const [victoryStats, setVictoryStats] = useState<{
    levelId: number;
    timeSeconds: number;
    attempts: number;
  } | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(() => {
    const lvl = getLevelById(currentLevelId);
    return {
      levelId: lvl.id,
      levelName: lvl.name,
      chapterTitle: lvl.chapterTitle,
      subtitle: lvl.subtitle,
      hint: lvl.hint,
      activeRules: lvl.activeRules,
      gravityDir: lvl.initialGravity,
      controlsReversed: Boolean(lvl.initialControlsReversed),
      timeFrozen: false,
      elapsedTime: 0,
      attempts: 1,
      bannerTitle: lvl.introTitle ?? null,
      bannerText: lvl.introBody ?? null,
      bannerVisible: Boolean(lvl.introTitle),
    };
  });

  const soundEngine = useMemo(() => new SoundEngine(), []);

  // Sync audio settings
  useEffect(() => {
    soundEngine.setSettings(
      saveData.soundEnabled,
      saveData.musicVolume,
      saveData.sfxVolume
    );
  }, [
    soundEngine,
    saveData.soundEnabled,
    saveData.musicVolume,
    saveData.sfxVolume,
  ]);

  // Mirror game state to body attribute immediately
  useEffect(() => {
    document.body.dataset.state = screenState;
  }, [screenState]);

  const startPlayingLevel = useCallback(
    (levelId: number) => {
      soundEngine.unlock();
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      setCurrentLevelId(levelId);
      setRestartNonce((n) => n + 1);
      setActiveModal('none');
      setVictoryStats(null);
      document.body.dataset.state = 'playing';
      setScreenState('playing');
    },
    [soundEngine]
  );

  const handleStartPrimary = useCallback(() => {
    startPlayingLevel(currentLevelId);
  }, [currentLevelId, startPlayingLevel]);

  const handleRestartLevel = useCallback(() => {
    soundEngine.unlock();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setVictoryStats(null);
    setRestartNonce((n) => n + 1);
    document.body.dataset.state = 'playing';
    setScreenState('playing');
  }, [soundEngine]);

  const handleToggleSound = useCallback(() => {
    soundEngine.unlock();
    setSaveData((prev) => {
      const next = { ...prev, soundEnabled: !prev.soundEnabled };
      writeSaveData(next);
      return next;
    });
  }, [soundEngine]);

  const handleUpdateSettings = useCallback((partial: Partial<SaveData>) => {
    setSaveData((prev) => {
      const next = { ...prev, ...partial };
      writeSaveData(next);
      return next;
    });
  }, []);

  const handleResetProgress = useCallback(() => {
    const reset = { ...DEFAULT_SAVE, levels: {} };
    writeSaveData(reset);
    setSaveData(reset);
    setCurrentLevelId(1);
    setRestartNonce((n) => n + 1);
  }, []);

  const handleLevelComplete = useCallback(
    (timeSeconds: number, attempts: number) => {
      setVictoryStats({
        levelId: currentLevelId,
        timeSeconds,
        attempts,
      });
      setSaveData((prev) =>
        recordLevelCompletion(prev, currentLevelId, timeSeconds, attempts)
      );
      document.body.dataset.state = 'gameover';
      setScreenState('gameover');
    },
    [currentLevelId]
  );

  // Global keyboard shortcuts (Title Enter/Space, Pause Esc/P, Restart R, Mute M)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (activeModal !== 'none') {
        if (e.code === 'Escape') {
          setActiveModal('none');
        }
        return;
      }

      if (screenState === 'title') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          handleStartPrimary();
        }
        return;
      }

      if (screenState === 'playing') {
        if (e.code === 'Escape' || e.code === 'KeyP') {
          e.preventDefault();
          document.body.dataset.state = 'paused';
          setScreenState('paused');
        } else if (e.code === 'KeyR') {
          e.preventDefault();
          handleRestartLevel();
        } else if (e.code === 'KeyM') {
          e.preventDefault();
          handleToggleSound();
        }
      } else if (screenState === 'paused') {
        if (e.code === 'Escape' || e.code === 'KeyP') {
          e.preventDefault();
          document.body.dataset.state = 'playing';
          setScreenState('playing');
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeModal,
    screenState,
    handleStartPrimary,
    handleRestartLevel,
    handleToggleSound,
  ]);

  const currentLevelDef = getLevelById(currentLevelId);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#070b18] text-slate-100">
      {/* Live 3D World Viewport */}
      {!webglError ? (
        <GameViewport
          screenState={screenState}
          currentLevelId={currentLevelId}
          restartNonce={restartNonce}
          mouseSensitivity={saveData.mouseSensitivity}
          soundEngine={soundEngine}
          onHudUpdate={setHud}
          onLevelComplete={handleLevelComplete}
          onWebglError={setWebglError}
        />
      ) : (
        <div className="fixed inset-0 flex items-center justify-center p-8 text-center">
          <div className="max-w-md p-6 rounded-xl border border-white/15 bg-slate-900">
            <h1 className="font-display text-2xl font-semibold text-white">
              RULEBREAK
            </h1>
            <p className="text-sm text-slate-300 mt-2">{webglError}</p>
          </div>
        </div>
      )}

      {/* Title Screen Overlay */}
      {screenState === 'title' && activeModal === 'none' && (
        <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-5 sm:p-10">
          {/* Top-right Sound Toggle */}
          <div className="flex justify-end pointer-events-auto">
            <button
              type="button"
              onClick={handleToggleSound}
              aria-label={
                saveData.soundEnabled ? 'Mute audio' : 'Unmute audio'
              }
              className="w-10 h-10 rounded-lg border border-white/15 flex items-center justify-center text-slate-200 hover:text-white hover:border-cyan-400/60 transition-colors cursor-pointer"
              style={{ backgroundColor: 'rgba(8, 12, 24, 0.84)' }}
            >
              {saveData.soundEnabled ? (
                <Volume2 size={18} />
              ) : (
                <VolumeX size={18} />
              )}
            </button>
          </div>

          {/* Asymmetric Left-Third Lockup over Calm Negative Space */}
          <div
            className="max-w-md pointer-events-auto p-6 sm:p-8 rounded-xl border border-white/12 shadow-2xl"
            style={{ backgroundColor: 'rgba(7, 11, 24, 0.88)' }}
          >
            <div className="flex items-center gap-4">
              <TitleEmblem className="w-12 h-12 sm:w-14 sm:h-14 shrink-0 animate-subtle-float" />
              <div>
                <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white">
                  RULEBREAK
                </h1>
                <p className="text-sm text-slate-300 mt-1 text-balance">
                  The world has rules. Until it doesn’t.
                </p>
              </div>
            </div>

            <div className="mt-6 sm:mt-7 space-y-3">
              <button
                type="button"
                data-start="true"
                onClick={handleStartPrimary}
                className="w-full py-3.5 px-5 rounded-lg bg-cyan-400 text-slate-950 font-semibold text-base hover:bg-cyan-300 transition-colors flex items-center justify-center gap-2.5 cursor-pointer"
              >
                <Play size={18} fill="currentColor" />
                {saveData.highestUnlockedLevel > 1
                  ? `Play Chamber ${String(currentLevelId).padStart(2, '0')}`
                  : 'Play'}
              </button>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setActiveModal('levels')}
                  className="py-2.5 px-2.5 rounded-lg border border-white/15 bg-slate-900/75 text-slate-100 text-xs font-medium hover:border-cyan-400/50 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Grid size={14} />
                  Levels
                </button>
                <button
                  type="button"
                  onClick={() => setActiveModal('howto')}
                  className="py-2.5 px-2.5 rounded-lg border border-white/15 bg-slate-900/75 text-slate-100 text-xs font-medium hover:border-cyan-400/50 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <HelpCircle size={14} />
                  How to Play
                </button>
                <button
                  type="button"
                  onClick={() => setActiveModal('settings')}
                  className="py-2.5 px-2.5 rounded-lg border border-white/15 bg-slate-900/75 text-slate-100 text-xs font-medium hover:border-cyan-400/50 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Sliders size={14} />
                  Settings
                </button>
              </div>
            </div>
          </div>

          {/* Flat Bottom Safe-Margin Control Hint */}
          <div className="flex justify-center">
            <div
              className="px-3 py-1 rounded text-xs text-slate-300 text-center"
              style={{ backgroundColor: 'rgba(7, 11, 24, 0.78)' }}
            >
              WASD / Arrows Move · Space Jump · Drag / Q E Orbit Camera · Enter Start
            </div>
          </div>
        </div>
      )}

      {/* Playing HUD */}
      {screenState === 'playing' && (
        <GameHud
          hud={hud}
          soundEnabled={saveData.soundEnabled}
          onToggleSound={handleToggleSound}
          onRestart={handleRestartLevel}
          onPause={() => {
            document.body.dataset.state = 'paused';
            setScreenState('paused');
          }}
        />
      )}

      {/* Pause Modal */}
      {screenState === 'paused' && activeModal === 'none' && (
        <PauseModal
          levelId={currentLevelId}
          levelName={currentLevelDef.name}
          onResume={() => {
            document.body.dataset.state = 'playing';
            setScreenState('playing');
          }}
          onRestart={handleRestartLevel}
          onOpenLevels={() => setActiveModal('levels')}
          onOpenSettings={() => setActiveModal('settings')}
          onMainMenu={() => {
            document.body.dataset.state = 'title';
            setScreenState('title');
          }}
        />
      )}

      {/* Victory Modal */}
      {screenState === 'gameover' && victoryStats && activeModal === 'none' && (
        <VictoryModal
          levelId={victoryStats.levelId}
          levelName={getLevelById(victoryStats.levelId).name}
          timeSeconds={victoryStats.timeSeconds}
          bestTime={
            saveData.levels[victoryStats.levelId]?.bestTime ??
            victoryStats.timeSeconds
          }
          attempts={victoryStats.attempts}
          hasNextLevel={victoryStats.levelId < 15}
          onNextLevel={() => startPlayingLevel(victoryStats.levelId + 1)}
          onReplay={() => startPlayingLevel(victoryStats.levelId)}
          onMainMenu={() => {
            setVictoryStats(null);
            document.body.dataset.state = 'title';
            setScreenState('title');
          }}
        />
      )}

      {/* Sub-Modals */}
      {activeModal === 'levels' && (
        <LevelSelectModal
          saveData={saveData}
          currentLevelId={currentLevelId}
          onSelectLevel={(id) => startPlayingLevel(id)}
          onClose={() => setActiveModal('none')}
        />
      )}

      {activeModal === 'howto' && (
        <HowToPlayModal onClose={() => setActiveModal('none')} />
      )}

      {activeModal === 'settings' && (
        <SettingsModal
          saveData={saveData}
          onUpdateSettings={handleUpdateSettings}
          onResetProgress={handleResetProgress}
          onClose={() => setActiveModal('none')}
        />
      )}
    </main>
  );
}
