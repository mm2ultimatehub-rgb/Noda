export type RepeatMode = 'off' | 'all' | 'one';

export type PlaybackPreferences = {
  shuffle: boolean;
  repeatMode: RepeatMode;
};

/**
 * Selects the next item for both manual skip actions and natural track completion.
 * Manual skips wrap around; natural completion only wraps when repeat-all is active.
 */
export function getNextTrackId(
  trackIds: string[],
  currentTrackId: string | null,
  direction: -1 | 1,
  preferences: PlaybackPreferences,
  random: () => number = Math.random,
  completed = false,
): string | null {
  if (trackIds.length === 0) return null;
  const currentIndex = trackIds.indexOf(currentTrackId ?? '');

  if (completed && preferences.repeatMode === 'one') {
    return currentIndex >= 0 ? trackIds[currentIndex] : trackIds[0];
  }

  if (preferences.shuffle && trackIds.length > 1) {
    const choices = trackIds.filter((id) => id !== currentTrackId);
    const safeRandom = Math.min(0.999999, Math.max(0, random()));
    return choices[Math.floor(safeRandom * choices.length)] ?? null;
  }

  if (currentIndex < 0) return trackIds[0];
  const nextIndex = currentIndex + direction;
  if (nextIndex >= 0 && nextIndex < trackIds.length) return trackIds[nextIndex];
  if (completed && preferences.repeatMode === 'off') return null;
  return trackIds[(nextIndex + trackIds.length) % trackIds.length];
}
