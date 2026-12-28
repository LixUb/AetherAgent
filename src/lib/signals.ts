import { jakartaDay, type Snapshot } from "./alerts.ts";

export const LIMITS = { movePct: 3, rsiHigh: 70, rsiLow: 30, lossPct: 8 };

export interface Signal { symbol: string; key: string; text: string }

/** What is worth telling the owner about. `averagePrice` is set for holdings only. */
export function signals(symbol: string, s: Snapshot, averagePrice: number | null, now: Date): Signal[] {
  const day = jakartaDay(now);
  // No quote from today (weekend, holiday, stale data): stay quiet.
  if (jakartaDay(s.asOf) !== day) return [];
  const found: Signal[] = [];
  const add = (kind: string, period: string, text: string) =>
    found.push({ symbol, key: `/stocks/${symbol}#${kind}-${period}`, text: `${symbol}: ${text} (harga ${s.price})` });

  if (Math.abs(s.changePct) >= LIMITS.movePct) add("move", day, `bergerak ${s.changePct.toFixed(2)}% hari ini`);
  if (s.rsi !== null && s.rsi >= LIMITS.rsiHigh) add("rsi-high", day, `RSI ${s.rsi.toFixed(0)}, tinggi`);
  if (s.rsi !== null && s.rsi <= LIMITS.rsiLow) add("rsi-low", day, `RSI ${s.rsi.toFixed(0)}, rendah`);
  const [before, after] = s.macdGap;
  if (before !== null && after !== null) {
    if (before <= 0 && after > 0) add("macd-up", day, "MACD memotong ke atas garis sinyal");
    if (before >= 0 && after < 0) add("macd-down", day, "MACD memotong ke bawah garis sinyal");
  }
  if (averagePrice) {
    const pnl = (s.price / averagePrice - 1) * 100;
    // Once a month, not every day the position stays under water.
    if (pnl <= -LIMITS.lossPct) add("loss", day.slice(0, 7), `posisimu rugi ${Math.abs(pnl).toFixed(1)}% dari harga rata-rata ${averagePrice}`);
  }
  return found;
}
