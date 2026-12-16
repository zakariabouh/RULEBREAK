import { SaveData } from './types';

const STORAGE_KEY = 'rulebreak_save_v1';

export const DEFAULT_SAVE: SaveData = {
  highestUnlockedLevel: 1,
  levels: {},
  soundEnabled: true,
  musicVolume: 0.45,
  sfxVolume: 0.7,
  mouseSensitivity: 1.0,
};

export function loadSaveData(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVE, levels: {} };
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      highestUnlockedLevel:
        typeof parsed.highestUnlockedLevel === 'number'
          ? Math.max(1, Math.min(15, parsed.highestUnlockedLevel))
          : 1,
      levels: parsed.levels ?? {},
      soundEnabled:
        typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      musicVolume:
        typeof parsed.musicVolume === 'number' ? parsed.musicVolume : 0.45,
      sfxVolume: typeof parsed.sfxVolume === 'number' ? parsed.sfxVolume : 0.7,
      mouseSensitivity:
        typeof parsed.mouseSensitivity === 'number'
          ? parsed.mouseSensitivity
          : 1.0,
    };
  } catch {
    return { ...DEFAULT_SAVE, levels: {} };
  }
}

export function writeSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

export function recordLevelCompletion(
  current: SaveData,
  levelId: number,
  timeSeconds: number,
  attempts: number
): SaveData {
  const prev = current.levels[levelId];
  const bestTime =
    prev?.bestTime != null ? Math.min(prev.bestTime, timeSeconds) : timeSeconds;
  const next: SaveData = {
    ...current,
    highestUnlockedLevel: Math.min(
      15,
      Math.max(current.highestUnlockedLevel, levelId + 1)
    ),
    levels: {
      ...current.levels,
      [levelId]: {
        completed: true,
        bestTime,
        attempts: (prev?.attempts ?? 0) + attempts,
      },
    },
  };
  writeSaveData(next);
  return next;
}
