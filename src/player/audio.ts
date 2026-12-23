const VOLUME_KEY = "spinjitzu_player_volume";
const MUTED_KEY = "spinjitzu_player_muted";
const DEFAULT_VOLUME = 80;

export interface AudioSettings {
  volume: number;
  muted: boolean;
}

export function clampVolume(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.min(100, Math.round(value))) : DEFAULT_VOLUME;
}

export function loadAudio(): AudioSettings {
  try {
    const volume = localStorage.getItem(VOLUME_KEY);
    return {
      volume: volume === null ? DEFAULT_VOLUME : clampVolume(Number(volume)),
      muted: localStorage.getItem(MUTED_KEY) === "true",
    };
  } catch {
    return { volume: DEFAULT_VOLUME, muted: false };
  }
}

export function saveAudio({ volume, muted }: AudioSettings): void {
  try {
    localStorage.setItem(VOLUME_KEY, String(clampVolume(volume)));
    localStorage.setItem(MUTED_KEY, String(muted));
  } catch {
    return;
  }
}
