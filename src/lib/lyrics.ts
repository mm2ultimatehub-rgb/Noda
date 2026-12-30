export type LyricLine = { time: number; text: string };
export type ParsedLyrics = { lines: LyricLine[]; offsetMs: number };

export function parseLrc(source: string): ParsedLyrics {
  const lines: LyricLine[] = [];
  let offsetMs = 0;
  for (const rawLine of source.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const line = rawLine.trim();
    const offsetMatch = line.match(/^\[offset:\s*(-?\d+)\s*\]$/i);
    if (offsetMatch) { offsetMs = Number(offsetMatch[1]); continue; }
    const timestamps = [...line.matchAll(/\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g)];
    if (!timestamps.length) continue;
    const text = line.replace(/\[(?:\d{1,3}:\d{2})(?:[.:]\d{1,3})?\]/g, '').trim();
    if (!text) continue;
    for (const match of timestamps) {
      const minutes = Number(match[1]);
      const seconds = Number(match[2]);
      const fraction = match[3] ?? '0';
      if (seconds > 59) continue;
      const fractionSeconds = Number('0.' + fraction.padEnd(3, '0'));
      const time = minutes * 60 + seconds + fractionSeconds;
      if (Number.isFinite(time)) lines.push({ time, text });
    }
  }
  lines.sort((a, b) => a.time - b.time);
  return { lines, offsetMs };
}

export function findActiveLyric(lines: LyricLine[], currentTime: number, offsetMs = 0): number {
  const target = currentTime - offsetMs / 1000;
  let low = 0, high = lines.length - 1, result = -1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (lines[middle].time <= target) { result = middle; low = middle + 1; }
    else high = middle - 1;
  }
  return result;
}
