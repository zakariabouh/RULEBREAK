import React from 'react';
import { Volume2, VolumeX, RotateCcw, Pause } from 'lucide-react';
import { HudSnapshot } from './GameViewport';
import { GravityDir, RuleId } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onRestart: () => void;
  onPause: () => void;
}

const RULE_LABELS: Record<RuleId, string> = {
  NORMAL: 'Standard Physics',
  GRAVITY_SHIFT: 'Gravity Shift',
  WALLS_ARE_FLOORS: 'Walkable Walls',
  OBJECT_DUPLICATION: 'Duplication',
  PHYSICAL_SHADOWS: 'Solid Shadows',
  REVERSED_CONTROLS: 'Inverted Nerves',
  INVISIBLE_PLATFORMS: 'Unseen Spans',
  TIME_DISTORTION: 'Time Distortion',
  WORLD_ROTATION: 'World Rotation',
  RULE_BETRAYAL: 'Unstable Rules',
};

const GRAVITY_NAMES: Record<GravityDir, string> = {
  down: 'Down',
  up: 'Up',
  left: 'Left',
  right: 'Right',
  forward: 'Forward',
  backward: 'Backward',
};

export function formatTime(sec: number): string {
  const whole = Math.floor(sec);
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  const tenths = Math.floor((sec - whole) * 10);
  return `${mins}:${secs.toString().padStart(2, '0')}.${tenths}`;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  soundEnabled,
  onToggleSound,
  onRestart,
  onPause,
}) => {
  const isGravityAltered = hud.gravityDir !== 'down';

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4 sm:p-6">
      {/* Top Perimeter Clusters */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left: Chamber Info & Live Physics State */}
        <div
          className="px-4 py-3 rounded-lg border border-white/12 max-w-md"
          style={{ backgroundColor: 'rgba(8, 12, 24, 0.84)' }}
        >
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span className="font-mono-nums text-cyan-300 font-semibold">
              {String(hud.levelId).padStart(2, '0')} / 15
            </span>
            <span aria-hidden="true">·</span>
            <span>{hud.chapterTitle}</span>
          </div>
          <h2 className="font-display text-xl font-semibold text-white tracking-tight mt-0.5">
            {hud.levelName}
          </h2>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 text-xs">
            <span
              className={
                isGravityAltered
                  ? 'text-purple-300 font-medium'
                  : 'text-cyan-300 font-medium'
              }
            >
              Gravity: {GRAVITY_NAMES[hud.gravityDir]}
            </span>
            {hud.controlsReversed && (
              <>
                <span className="text-slate-600" aria-hidden="true">
                  ·
                </span>
                <span className="text-amber-300 font-semibold">
                  Controls: Inverted
                </span>
              </>
            )}
            {hud.timeFrozen && (
              <>
                <span className="text-slate-600" aria-hidden="true">
                  ·
                </span>
                <span className="text-sky-300 font-semibold">Time: Frozen</span>
              </>
            )}
            <span className="text-slate-600" aria-hidden="true">
              ·
            </span>
            <span className="text-slate-300 font-mono-nums">
              {formatTime(hud.elapsedTime)}
            </span>
            <span className="text-slate-600" aria-hidden="true">
              ·
            </span>
            <span className="text-slate-400 font-mono-nums">
              Attempt {hud.attempts}
            </span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {hud.activeRules.map((r) => RULE_LABELS[r]).join(' · ')}
          </div>
        </div>

        {/* Top-Right: Utility Action Square Buttons */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleSound();
            }}
            aria-label={soundEnabled ? 'Mute audio' : 'Unmute audio'}
            title="Toggle Audio (M)"
            className="w-10 h-10 rounded-lg border border-white/15 flex items-center justify-center text-slate-200 hover:text-white hover:border-cyan-400/60 transition-colors cursor-pointer"
            style={{ backgroundColor: 'rgba(8, 12, 24, 0.86)' }}
          >
            {soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            aria-label="Restart level"
            title="Restart Level (R)"
            className="w-10 h-10 rounded-lg border border-white/15 flex items-center justify-center text-slate-200 hover:text-white hover:border-cyan-400/60 transition-colors cursor-pointer"
            style={{ backgroundColor: 'rgba(8, 12, 24, 0.86)' }}
          >
            <RotateCcw size={18} />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            aria-label="Pause game"
            title="Pause (Esc / P)"
            className="w-10 h-10 rounded-lg border border-white/15 flex items-center justify-center text-slate-200 hover:text-white hover:border-cyan-400/60 transition-colors cursor-pointer"
            style={{ backgroundColor: 'rgba(8, 12, 24, 0.86)' }}
          >
            <Pause size={18} />
          </button>
        </div>
      </div>

      {/* Top-Center Rule / Betrayal Banner (keeps central portal sightline clear) */}
      {hud.bannerVisible && hud.bannerTitle && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-10 max-w-md w-[90vw] sm:w-auto text-center pointer-events-none">
          <div
            className="inline-block px-5 py-2.5 rounded-lg border border-purple-400/40 shadow-lg"
            style={{ backgroundColor: 'rgba(10, 14, 28, 0.92)' }}
          >
            <div className="font-display text-xs font-semibold tracking-wide text-purple-300">
              {hud.bannerTitle}
            </div>
            {hud.bannerText && (
              <div className="text-xs sm:text-sm text-slate-100 mt-0.5">
                {hud.bannerText}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Bottom Safe-Margin Contextual Hint & Controls Guide */}
      <div className="flex flex-col items-center gap-1.5 mt-auto">
        <div
          className="px-4 py-1.5 rounded-md border border-white/10 text-xs text-slate-200 text-center max-w-2xl"
          style={{ backgroundColor: 'rgba(8, 12, 24, 0.88)' }}
        >
          {hud.hint}
        </div>
        <div
          className="px-3 py-1 rounded text-[11px] text-slate-300 tracking-wide text-center"
          style={{ backgroundColor: 'rgba(7, 11, 24, 0.78)' }}
        >
          WASD / Arrows Move · Space Jump · Drag / Q E Orbit Camera · R Restart · Esc Pause
        </div>
      </div>
    </div>
  );
};
