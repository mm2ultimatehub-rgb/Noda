export type SavedPlayerState = {
  currentTrackId: string | null;
  queueIds: string[];
  volume: number;
  muted: boolean;
  currentTime: number;
  shuffle: boolean;
  repeatMode: 'off' | 'all' | 'one';
};

const STORAGE_KEY = 'noda-player-state-v1';
const DEFAULT_STATE: SavedPlayerState = {
  currentTrackId: null, queueIds: [], volume: 0.82, muted: false, currentTime: 0, shuffle: false, repeatMode: 'off',
};

export function loadPlayerState(): SavedPlayerState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const value = JSON.parse(raw) as Partial<SavedPlayerState>;
    return {
      currentTrackId: typeof value.currentTrackId === 'string' ? value.currentTrackId : null,
      queueIds: Array.isArray(value.queueIds) ? value.queueIds.filter((id): id is string => typeof id === 'string') : [],
      volume: typeof value.volume === 'number' && Number.isFinite(value.volume) ? Math.min(1, Math.max(0, value.volume)) : DEFAULT_STATE.volume,
      muted: value.muted === true,
      currentTime: typeof value.currentTime === 'number' && Number.isFinite(value.currentTime) ? Math.max(0, value.currentTime) : 0,
      shuffle: value.shuffle === true,
      repeatMode: value.repeatMode === 'all' || value.repeatMode === 'one' ? value.repeatMode : 'off',
    };
  } catch { return DEFAULT_STATE; }
}

export function savePlayerState(state: SavedPlayerState): void {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
  catch { /* Playback continues when storage is unavailable or full. */ }
}
