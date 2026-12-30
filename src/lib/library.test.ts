import { describe, expect, it } from 'vitest';
import { inferTrackMetadata } from './library';

describe('inferTrackMetadata', () => {
  it('extracts artist and title from Artist - Title filenames', () => {
    expect(inferTrackMetadata('M83 - Midnight City.mp3')).toEqual({ artist: 'M83', title: 'Midnight City' });
  });
  it('keeps filenames without a clear separator as local tracks', () => {
    expect(inferTrackMetadata('Unknown Song.flac')).toEqual({ artist: 'Yerel koleksiyon', title: 'Unknown Song' });
  });
  it('does not produce empty artist or title fields', () => {
    expect(inferTrackMetadata(' - .mp3')).toEqual({ artist: 'Yerel koleksiyon', title: '- ' });
  });
});
