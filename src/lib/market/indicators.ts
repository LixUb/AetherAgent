/** Pure indicator functions. Output arrays align with input; null = not enough history. */
export type Series = (number | null)[];

export function sma(values: readonly number[], period: number): Series {
  let sum = 0;
  return values.map((v, i) => {
    sum += v;
    if (i >= period) sum -= values[i - period];
    return i >= period - 1 ? sum / period : null;
  });
}

/** Seeded with the SMA of the first `period` values. */
export function ema(values: readonly number[], period: number): Series {
  const k = 2 / (period + 1);
  let prev: number | null = null;
  let sum = 0;
  return values.map((v, i) => {
    if (i < period) {
      sum += v;
      if (i === period - 1) prev = sum / period;
      return prev;
    }
    prev = v * k + prev! * (1 - k);
    return prev;
  });
}

/** Wilder's RSI. */
export function rsi(values: readonly number[], period = 14): Series {
  const out: Series = values.map(() => null);
  let gain = 0;
  let loss = 0;
  for (let i = 1; i < values.length; i++) {
    const d = values[i] - values[i - 1];
    const n = Math.min(i, period);
    gain += (Math.max(d, 0) - gain) / n;
    loss += (Math.max(-d, 0) - loss) / n;
    if (i >= period) out[i] = gain + loss === 0 ? 50 : (100 * gain) / (gain + loss);
  }
  return out;
}

export function macd(values: readonly number[], fast = 12, slow = 26, signalPeriod = 9) {
  const f = ema(values, fast);
  const s = ema(values, slow);
  const line: Series = values.map((_, i) => (f[i] === null || s[i] === null ? null : f[i]! - s[i]!));
  const start = line.findIndex((v) => v !== null);
  const signal: Series = values.map(() => null);
  if (start >= 0) {
    ema(line.slice(start) as number[], signalPeriod).forEach((v, i) => (signal[start + i] = v));
  }
  const histogram: Series = line.map((v, i) => (v === null || signal[i] === null ? null : v - signal[i]!));
  return { line, signal, histogram };
}

export function bollinger(values: readonly number[], period = 20, width = 2) {
  const middle = sma(values, period);
  const band = (sign: number): Series =>
    middle.map((m, i) => {
      if (m === null) return null;
      const variance = values.slice(i - period + 1, i + 1).reduce((a, v) => a + (v - m) ** 2, 0) / period;
      return m + sign * width * Math.sqrt(variance);
    });
  return { middle, upper: band(1), lower: band(-1) };
}

/** Nearest swing low below and swing high above the last close. */
export function supportResistance(
  bars: readonly { high: number; low: number; close: number }[], lookback = 120, wing = 3,
) {
  const recent = bars.slice(-lookback);
  const last = recent.at(-1)?.close;
  const highs: number[] = [];
  const lows: number[] = [];
  for (let i = wing; i < recent.length - wing; i++) {
    const window = recent.slice(i - wing, i + wing + 1);
    if (recent[i].high === Math.max(...window.map((b) => b.high))) highs.push(recent[i].high);
    if (recent[i].low === Math.min(...window.map((b) => b.low))) lows.push(recent[i].low);
  }
  const below = lows.filter((v) => last !== undefined && v < last);
  const above = highs.filter((v) => last !== undefined && v > last);
  return {
    support: below.length ? Math.max(...below) : null,
    resistance: above.length ? Math.min(...above) : null,
  };
}

export type Trend = "up" | "down" | "sideways" | "unknown";

/** Up: close > MA50 > MA200. Down: the reverse. Otherwise sideways. */
export function trend(closes: readonly number[]): Trend {
  const close = closes.at(-1);
  const ma50 = sma(closes, 50).at(-1);
  const ma200 = sma(closes, 200).at(-1);
  if (close === undefined || ma50 == null || ma200 == null) return "unknown";
  if (close > ma50 && ma50 > ma200) return "up";
  if (close < ma50 && ma50 < ma200) return "down";
  return "sideways";
}

export function technicalSnapshot(closes: readonly number[]) {
  const m = macd(closes);
  return {
    close: closes.at(-1) ?? null,
    ma20: sma(closes, 20).at(-1) ?? null,
    ma50: sma(closes, 50).at(-1) ?? null,
    ma200: sma(closes, 200).at(-1) ?? null,
    rsi: rsi(closes).at(-1) ?? null,
    macd: m.line.at(-1) ?? null,
    macdSignal: m.signal.at(-1) ?? null,
    trend: trend(closes),
  };
}
export type Technicals = ReturnType<typeof technicalSnapshot>;

/** Bars from the last N calendar months, counted back from the latest bar. */
export function lastMonths<T extends { date: Date | string }>(bars: T[], months: number): T[] {
  if (!bars.length) return bars;
  const cutoff = new Date(bars[bars.length - 1].date);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - months);
  return bars.filter((b) => new Date(b.date) >= cutoff);
}
