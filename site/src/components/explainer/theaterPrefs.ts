export const AUDIO_MUTED_STORAGE_KEY = 'ai-weekend-manual:audio-muted:v1';
export const THEATER_PREFS_STORAGE_KEY = 'ai-weekend-manual:theater-prefs:v1';

export type PlaybackSpeed = 0.75 | 1 | 1.5;

export interface TheaterPrefs {
  speed: PlaybackSpeed;
  pausePerBeat: boolean;
}

const DEFAULT_PREFS: TheaterPrefs = {
  speed: 1,
  pausePerBeat: false,
};

function isValidSpeed(value: unknown): value is PlaybackSpeed {
  return value === 0.75 || value === 1 || value === 1.5;
}

export function loadAudioMuted(): boolean {
  try {
    return localStorage.getItem(AUDIO_MUTED_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveAudioMuted(muted: boolean): void {
  try {
    localStorage.setItem(AUDIO_MUTED_STORAGE_KEY, muted ? '1' : '0');
  } catch {
    // ignore storage restrictions
  }
}

export function loadTheaterPrefs(): TheaterPrefs {
  try {
    const raw = localStorage.getItem(THEATER_PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<TheaterPrefs> | null;
    if (!parsed || typeof parsed !== 'object') return DEFAULT_PREFS;
    return {
      speed: isValidSpeed(parsed.speed) ? parsed.speed : DEFAULT_PREFS.speed,
      pausePerBeat:
        typeof parsed.pausePerBeat === 'boolean'
          ? parsed.pausePerBeat
          : DEFAULT_PREFS.pausePerBeat,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function saveTheaterPrefs(prefs: TheaterPrefs): void {
  try {
    localStorage.setItem(THEATER_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage restrictions
  }
}
