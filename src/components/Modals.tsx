import React, { useState } from 'react';
import {
  Check,
  Lock,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { LEVELS } from '../game/levels';
import { SaveData } from '../game/types';
import { formatTime } from './GameHud';

interface LevelSelectModalProps {
  saveData: SaveData;
  currentLevelId: number;
  onSelectLevel: (levelId: number) => void;
  onClose: () => void;
}

export const LevelSelectModal: React.FC<LevelSelectModalProps> = ({
  saveData,
  currentLevelId,
  onSelectLevel,
  onClose,
}) => {
  const chapters = [1, 2, 3, 4, 5];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Level Selection"
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(4, 7, 15, 0.86)' }}
    >
      <div
        className="w-full max-w-4xl max-h-[88vh] overflow-y-auto rounded-xl border border-white/15 p-6 shadow-2xl"
        style={{ backgroundColor: '#0c1222' }}
      >
        <div className="flex items-center justify-between pb-4 border-b border-white/10">
          <div>
            <h2 className="font-display text-2xl font-semibold text-white">
              Select Chamber
            </h2>
            <p className="text-sm text-slate-400 mt-0.5">
              Fifteen rooms across five shifting realities.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close level selection"
            className="w-10 h-10 rounded-lg border border-white/15 flex items-center justify-center text-slate-300 hover:text-white hover:border-white/30 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mt-5 space-y-6">
          {chapters.map((ch) => {
            const chapterLevels = LEVELS.filter((l) => l.chapter === ch);
            const title = chapterLevels[0]?.chapterTitle ?? `Chapter ${ch}`;
            return (
              <div key={ch}>
                <h3 className="text-sm font-semibold text-slate-300 mb-2.5">
                  {title}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {chapterLevels.map((lvl) => {
                    const unlocked = lvl.id <= saveData.highestUnlockedLevel;
                    const progress = saveData.levels[lvl.id];
                    const isCurrent = lvl.id === currentLevelId;
                    return (
                      <button
                        key={lvl.id}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => onSelectLevel(lvl.id)}
                        className={`text-left p-4 rounded-lg border transition-colors ${
                          unlocked
                            ? isCurrent
                              ? 'border-cyan-400 bg-cyan-950/40 hover:bg-cyan-950/60 cursor-pointer'
                              : 'border-white/12 bg-slate-900/70 hover:border-cyan-400/60 cursor-pointer'
                            : 'border-white/5 bg-slate-950/50 opacity-50 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono-nums text-xs text-cyan-300 font-semibold">
                            Chamber {String(lvl.id).padStart(2, '0')}
                          </span>
                          {progress?.completed ? (
                            <span
                              className="text-emerald-400 flex items-center gap-1 text-xs font-medium"
                              title="Completed"
                            >
                              <Check size={14} />
                              Done
                            </span>
                          ) : !unlocked ? (
                            <Lock size={14} className="text-slate-500" />
                          ) : null}
                        </div>
                        <div className="font-display text-base font-semibold text-white mt-1">
                          {lvl.name}
                        </div>
                        <div className="text-xs text-slate-400 mt-1 line-clamp-1">
                          {lvl.subtitle}
                        </div>
                        {progress?.bestTime != null && (
                          <div className="text-xs text-emerald-300 font-mono-nums mt-2">
                            Best {formatTime(progress.bestTime)}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface HowToPlayModalProps {
  onClose: () => void;
}

export const HowToPlayModal: React.FC<HowToPlayModalProps> = ({ onClose }) => {
  const legend = [
    {
      color: 'bg-cyan-400',
      label: 'Cyan Geometry',
      desc: 'Standard paths and your automaton—usually stable until a rule breaks.',
    },
    {
      color: 'bg-purple-500',
      label: 'Violet Pads & Wall Floors',
      desc: 'Shifts the gravity vector onto walls or ceilings.',
    },
    {
      color: 'bg-amber-400',
      label: 'Amber Prisms & Beacons',
      desc: 'Interactive duplicators, pressure plates, and light-shadow switches.',
    },
    {
      color: 'bg-red-500',
      label: 'Crimson Surfaces',
      desc: 'Lethal hazards and destabilized platforms. Avoid contact.',
    },
    {
      color: 'bg-emerald-500',
      label: 'Emerald Portal',
      desc: 'The exit out of each chamber.',
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="How to Play"
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(4, 7, 15, 0.86)' }}
    >
      <div
        className="w-full max-w-xl rounded-xl border border-white/15 p-6 shadow-2xl"
        style={{ backgroundColor: '#0c1222' }}
      >
        <div className="flex items-center justify-between pb-4 border-b border-white/10">
          <h2 className="font-display text-2xl font-semibold text-white">
            How to Play
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close how to play"
            className="w-10 h-10 rounded-lg border border-white/15 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-sm text-slate-300">
          <p className="leading-relaxed">
            Reach the glowing emerald portal in each chamber. Observe the color of
            the geometry, test how objects react, and stay alert—rules established
            in early rooms may be deliberately broken later.
          </p>

          <div className="grid grid-cols-2 gap-3 py-2 border-y border-white/10 text-xs">
            <div>
              <div className="font-semibold text-white">Move</div>
              <div className="text-slate-400 mt-0.5">WASD or Arrow Keys</div>
            </div>
            <div>
              <div className="font-semibold text-white">Jump</div>
              <div className="text-slate-400 mt-0.5">Spacebar (hold for height)</div>
            </div>
            <div>
              <div className="font-semibold text-white">Orbit Camera</div>
              <div className="text-slate-400 mt-0.5">Drag Mouse or press Q / E</div>
            </div>
            <div>
              <div className="font-semibold text-white">Quick Actions</div>
              <div className="text-slate-400 mt-0.5">R Restart · M Mute · Esc Pause</div>
            </div>
          </div>

          <div className="space-y-2.5">
            {legend.map((item) => (
              <div key={item.label} className="flex items-start gap-3">
                <span
                  className={`w-3.5 h-3.5 rounded-sm mt-0.5 shrink-0 ${item.color}`}
                />
                <div>
                  <div className="font-semibold text-white text-xs">
                    {item.label}
                  </div>
                  <div className="text-xs text-slate-400">{item.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 transition-colors cursor-pointer"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
};

interface SettingsModalProps {
  saveData: SaveData;
  onUpdateSettings: (partial: Partial<SaveData>) => void;
  onResetProgress: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  saveData,
  onUpdateSettings,
  onResetProgress,
  onClose,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(4, 7, 15, 0.86)' }}
    >
      <div
        className="w-full max-w-md rounded-xl border border-white/15 p-6 shadow-2xl"
        style={{ backgroundColor: '#0c1222' }}
      >
        <div className="flex items-center justify-between pb-4 border-b border-white/10">
          <h2 className="font-display text-2xl font-semibold text-white">
            Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="w-10 h-10 rounded-lg border border-white/15 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-200">
              Audio Enabled
            </span>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({ soundEnabled: !saveData.soundEnabled })
              }
              className={`px-3.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-2 cursor-pointer ${
                saveData.soundEnabled
                  ? 'border-cyan-400/50 bg-cyan-950/50 text-cyan-200'
                  : 'border-white/15 bg-slate-900 text-slate-400'
              }`}
            >
              {saveData.soundEnabled ? (
                <>
                  <Volume2 size={14} /> On
                </>
              ) : (
                <>
                  <VolumeX size={14} /> Muted
                </>
              )}
            </button>
          </div>

          <label className="block">
            <div className="flex justify-between text-xs text-slate-300 mb-1.5">
              <span>Music Volume</span>
              <span className="font-mono-nums">
                {Math.round(saveData.musicVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={saveData.musicVolume}
              onChange={(e) =>
                onUpdateSettings({ musicVolume: parseFloat(e.target.value) })
              }
              className="w-full accent-cyan-400"
            />
          </label>

          <label className="block">
            <div className="flex justify-between text-xs text-slate-300 mb-1.5">
              <span>Effects Volume</span>
              <span className="font-mono-nums">
                {Math.round(saveData.sfxVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={saveData.sfxVolume}
              onChange={(e) =>
                onUpdateSettings({ sfxVolume: parseFloat(e.target.value) })
              }
              className="w-full accent-cyan-400"
            />
          </label>

          <label className="block">
            <div className="flex justify-between text-xs text-slate-300 mb-1.5">
              <span>Camera Orbit Sensitivity</span>
              <span className="font-mono-nums">
                {saveData.mouseSensitivity.toFixed(1)}x
              </span>
            </div>
            <input
              type="range"
              min={0.4}
              max={2.0}
              step={0.1}
              value={saveData.mouseSensitivity}
              onChange={(e) =>
                onUpdateSettings({
                  mouseSensitivity: parseFloat(e.target.value),
                })
              }
              className="w-full accent-cyan-400"
            />
          </label>

          <div className="pt-4 border-t border-white/10 flex items-center justify-between">
            <span className="text-xs text-slate-400">Saved Progress</span>
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="px-3 py-1.5 rounded-lg border border-red-500/40 text-xs text-red-300 hover:bg-red-950/40 cursor-pointer"
              >
                Reset Save Data
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onResetProgress();
                    setConfirmReset(false);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-500 cursor-pointer"
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-3 py-1.5 rounded-lg border border-white/15 text-xs text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

interface PauseModalProps {
  levelId: number;
  levelName: string;
  onResume: () => void;
  onRestart: () => void;
  onOpenLevels: () => void;
  onOpenSettings: () => void;
  onMainMenu: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  levelId,
  levelName,
  onResume,
  onRestart,
  onOpenLevels,
  onOpenSettings,
  onMainMenu,
}) => {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Game Paused"
      className="fixed inset-0 z-20 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(4, 7, 15, 0.84)' }}
    >
      <div
        className="w-full max-w-sm rounded-xl border border-white/15 p-6 shadow-2xl text-center"
        style={{ backgroundColor: '#0c1222' }}
      >
        <div className="text-xs font-mono-nums text-cyan-300 font-semibold">
          Chamber {String(levelId).padStart(2, '0')}
        </div>
        <h2 className="font-display text-2xl font-semibold text-white mt-1">
          {levelName}
        </h2>
        <p className="text-xs text-slate-400 mt-1">Simulation Paused</p>

        <div className="mt-6 space-y-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-2.5 px-4 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play size={16} /> Resume
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full py-2.5 px-4 rounded-lg border border-white/15 bg-slate-900/80 text-white font-medium text-sm hover:border-cyan-400/50 transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw size={16} /> Restart Chamber
          </button>
          <button
            type="button"
            onClick={onOpenLevels}
            className="w-full py-2.5 px-4 rounded-lg border border-white/15 bg-slate-900/80 text-white font-medium text-sm hover:border-cyan-400/50 transition-colors cursor-pointer"
          >
            Select Chamber
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="w-full py-2.5 px-4 rounded-lg border border-white/15 bg-slate-900/80 text-white font-medium text-sm hover:border-cyan-400/50 transition-colors cursor-pointer"
          >
            Settings
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="w-full py-2.5 px-4 rounded-lg text-slate-400 hover:text-white text-sm transition-colors cursor-pointer"
          >
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
};

interface VictoryModalProps {
  levelId: number;
  levelName: string;
  timeSeconds: number;
  bestTime: number | null;
  attempts: number;
  hasNextLevel: boolean;
  onNextLevel: () => void;
  onReplay: () => void;
  onMainMenu: () => void;
}

export const VictoryModal: React.FC<VictoryModalProps> = ({
  levelId,
  levelName,
  timeSeconds,
  bestTime,
  attempts,
  hasNextLevel,
  onNextLevel,
  onReplay,
  onMainMenu,
}) => {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Chamber Cleared"
      className="fixed inset-0 z-20 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(4, 7, 15, 0.84)' }}
    >
      <div
        className="w-full max-w-md rounded-xl border border-emerald-400/35 p-7 shadow-2xl text-center"
        style={{ backgroundColor: '#0c1222' }}
      >
        <div className="w-12 h-12 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 flex items-center justify-center mx-auto">
          <Check size={24} />
        </div>

        <div className="text-xs font-mono-nums text-emerald-300 font-semibold mt-4">
          Chamber {String(levelId).padStart(2, '0')} Cleared
        </div>
        <h2 className="font-display text-3xl font-semibold text-white mt-1">
          {hasNextLevel ? levelName : 'All Realities Mastered'}
        </h2>
        {!hasNextLevel && (
          <p className="text-sm text-slate-300 mt-1.5">
            You escaped every shifting rule in RULEBREAK.
          </p>
        )}

        <div className="grid grid-cols-3 gap-3 mt-6 py-4 border-y border-white/10">
          <div>
            <div className="text-[11px] text-slate-400">Time</div>
            <div className="font-mono-nums text-lg font-semibold text-white mt-0.5">
              {formatTime(timeSeconds)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Best</div>
            <div className="font-mono-nums text-lg font-semibold text-emerald-300 mt-0.5">
              {bestTime != null ? formatTime(bestTime) : formatTime(timeSeconds)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Attempts</div>
            <div className="font-mono-nums text-lg font-semibold text-white mt-0.5">
              {attempts}
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col sm:flex-row gap-3">
          {hasNextLevel ? (
            <button
              type="button"
              data-start="true"
              onClick={onNextLevel}
              className="flex-1 py-3 px-5 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-sm hover:bg-emerald-400 transition-colors cursor-pointer"
            >
              Next Chamber
            </button>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={onMainMenu}
              className="flex-1 py-3 px-5 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-sm hover:bg-emerald-400 transition-colors cursor-pointer"
            >
              Return to Menu
            </button>
          )}
          <button
            type="button"
            onClick={onReplay}
            className="py-3 px-5 rounded-lg border border-white/15 bg-slate-900/80 text-white font-medium text-sm hover:border-white/30 transition-colors cursor-pointer"
          >
            Replay
          </button>
        </div>
      </div>
    </div>
  );
};
