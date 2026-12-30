import { describe, expect, it } from 'vitest';
import { findActiveLyric, parseLrc } from './lyrics';

describe('parseLrc', () => {
  it('parses offset and multiple timestamps per line', () => {
    const parsed = parseLrc('[ti:Song]\n[offset:-250]\n[00:12.5][00:22.50]First line\n[01:03.250]Second');
    expect(parsed.offsetMs).toBe(-250);
    expect(parsed.lines).toEqual([
      { time: 12.5, text: 'First line' },
      { time: 22.5, text: 'First line' },
      { time: 63.25, text: 'Second' },
    ]);
  });
  it('sorts timestamps and skips malformed or untimed rows', () => {
    const parsed = parseLrc('plain text\n[00:25.00]Later\n[00:08.00]Earlier\n[00:72.00]Invalid');
    expect(parsed.lines.map((line) => line.text)).toEqual(['Earlier', 'Later']);
  });
  it('supports a UTF-8 BOM and different fractional precision', () => {
    const parsed = parseLrc('\uFEFF[00:01.2]One\n[00:02.34]Two\n[00:03.456]Three');
    expect(parsed.lines.map((line) => line.time)).toEqual([1.2, 2.34, 3.456]);
  });
});

describe('findActiveLyric', () => {
  const lines = parseLrc('[00:03.00]A\n[00:07.00]B\n[00:12.00]C').lines;
  it('finds the current line with a binary search and offset', () => {
    expect(findActiveLyric(lines, 2.9)).toBe(-1);
    expect(findActiveLyric(lines, 7.1)).toBe(1);
    expect(findActiveLyric(lines, 11.6, -500)).toBe(2);
  });
  it('handles an empty list', () => { expect(findActiveLyric([], 50)).toBe(-1); });
});
