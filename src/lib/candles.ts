export interface Candle { time: string; open: number; high: number; low: number; close: number }

/**
 * Builds candles from a single-value series, `size` points per candle.
 * Open is the value before the group, so consecutive candles connect.
 */
export function toCandles(rows: { time: string; value: number }[], size = 1): Candle[] {
  const out: Candle[] = [];
  // Group from the end so the newest candle is always complete.
  for (let end = rows.length; end > 0; end -= size) {
    const start = Math.max(0, end - size);
    const group = rows.slice(start, end).map((r) => r.value);
    const open = start > 0 ? rows[start - 1].value : group[0];
    out.unshift({
      time: rows[end - 1].time,
      open,
      high: Math.max(open, ...group),
      low: Math.min(open, ...group),
      close: group[group.length - 1],
    });
  }
  return out;
}
