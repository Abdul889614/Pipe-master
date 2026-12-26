import { TOTAL_LEVELS } from './levels';
import type { ProgressData, SettingsData } from './types';

const PROGRESS_KEY = 'pipe_master_progress_v1';
const SETTINGS_KEY = 'pipe_master_settings_v1';

export const DEFAULT_PROGRESS: ProgressData = {
  unlockedLevel: 1,
  records: {},
};

export const DEFAULT_SETTINGS: SettingsData = {
  soundEnabled: true,
  musicEnabled: true,
};

export function loadProgress(): ProgressData {
  try {
    const raw = window.localStorage.getItem(PROGRESS_KEY);
    if (!raw) return { unlockedLevel: 1, records: {} };
    const parsed = JSON.parse(raw) as Partial<ProgressData>;
    const unlockedLevel =
      typeof parsed.unlockedLevel === 'number'
        ? Math.max(1, Math.min(TOTAL_LEVELS, Math.floor(parsed.unlockedLevel)))
        : 1;
    const records =
      parsed.records && typeof parsed.records === 'object' ? parsed.records : {};
    return { unlockedLevel, records };
  } catch {
    return { unlockedLevel: 1, records: {} };
  }
}

export function saveProgress(progress: ProgressData): void {
  try {
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota or privacy mode errors gracefully
  }
}

export function loadSettings(): SettingsData {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<SettingsData>;
    return {
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      musicEnabled: typeof parsed.musicEnabled === 'boolean' ? parsed.musicEnabled : true,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: SettingsData): void {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors gracefully
  }
}

export function clearProgress(): ProgressData {
  const fresh: ProgressData = { unlockedLevel: 1, records: {} };
  saveProgress(fresh);
  return fresh;
}

export function countTotalStars(progress: ProgressData): number {
  return Object.values(progress.records).reduce(
    (sum, rec) => sum + (typeof rec.bestStars === 'number' ? rec.bestStars : 0),
    0
  );
}

export function countCompletedLevels(progress: ProgressData): number {
  return Object.values(progress.records).filter((rec) => rec.bestStars >= 1).length;
}
