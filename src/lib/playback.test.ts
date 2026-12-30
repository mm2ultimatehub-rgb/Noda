import { describe, expect, it } from 'vitest';
import { getNextTrackId } from './playback';

describe('getNextTrackId', () => {
  const ids = ['a', 'b', 'c'];
  const normal = { shuffle: false, repeatMode: 'off' as const };

  it('returns null for an empty queue', () => {
    expect(getNextTrackId([], 'a', 1, normal)).toBeNull();
  });
  it('moves forward and backward in order', () => {
    expect(getNextTrackId(ids, 'a', 1, normal)).toBe('b');
    expect(getNextTrackId(ids, 'b', -1, normal)).toBe('a');
  });
  it('wraps for manual skip even when repeat is off', () => {
    expect(getNextTrackId(ids, 'c', 1, normal)).toBe('a');
  });
  it('stops after the final track when the queue completes and repeat is off', () => {
    expect(getNextTrackId(ids, 'c', 1, normal, Math.random, true)).toBeNull();
  });
  it('wraps after completion when repeat-all is active', () => {
    expect(getNextTrackId(ids, 'c', 1, { shuffle: false, repeatMode: 'all' }, Math.random, true)).toBe('a');
  });
  it('restarts the same track after completion in repeat-one mode', () => {
    expect(getNextTrackId(ids, 'b', 1, { shuffle: false, repeatMode: 'one' }, Math.random, true)).toBe('b');
  });
  it('does not choose the current item when shuffling a multi-track queue', () => {
    expect(getNextTrackId(ids, 'b', 1, { shuffle: true, repeatMode: 'off' }, () => 0)).toBe('a');
  });
  it('returns the current item when shuffle has only one track', () => {
    expect(getNextTrackId(['a'], 'a', 1, { shuffle: true, repeatMode: 'off' })).toBe('a');
  });
});
