import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadPlayerState, savePlayerState } from './playerState';

function createStorage() {
  const entries = new Map<string, string>();
  return { getItem: (key: string) => entries.get(key) ?? null, setItem: (key: string, value: string) => { entries.set(key, value); } };
}

describe('player state persistence', () => {
  beforeEach(() => { vi.stubGlobal('localStorage', createStorage()); });
  afterEach(() => { vi.unstubAllGlobals(); });
  it('returns safe defaults when there is no saved state', () => {
    expect(loadPlayerState()).toEqual({ currentTrackId: null, queueIds: [], volume: 0.82, muted: false, currentTime: 0, shuffle: false, repeatMode: 'off' });
  });
  it('round-trips the player position and queue', () => {
    const state = { currentTrackId: 'track-1', queueIds: ['track-1', 'track-2'], volume: 0.4, muted: true, currentTime: 89.5, shuffle: true, repeatMode: 'one' as const };
    savePlayerState(state);
    expect(loadPlayerState()).toEqual(state);
  });
  it('clamps volume and discards invalid queue entries', () => {
    localStorage.setItem('noda-player-state-v1', JSON.stringify({ currentTrackId: 12, queueIds: ['ok', null, 4], volume: 4, muted: 'yes', currentTime: -2 }));
    expect(loadPlayerState()).toEqual({ currentTrackId: null, queueIds: ['ok'], volume: 1, muted: false, currentTime: 0, shuffle: false, repeatMode: 'off' });
  });
  it('recovers from malformed persisted JSON', () => {
    localStorage.setItem('noda-player-state-v1', '{broken');
    expect(loadPlayerState().currentTrackId).toBeNull();
    expect(loadPlayerState().volume).toBe(0.82);
  });
});
