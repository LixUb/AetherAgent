import { z } from "zod";

const level = z.number().positive().finite();
export const conditionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("price_above"), value: level }),
  z.object({ type: z.literal("price_below"), value: level }),
  z.object({ type: z.literal("change_pct"), value: level }),
  z.object({ type: z.literal("rsi_above"), value: level.max(100) }),
  z.object({ type: z.literal("rsi_below"), value: level.max(100) }),
  z.object({ type: z.literal("macd_bullish") }),
  z.object({ type: z.literal("macd_bearish") }),
  z.object({ type: z.literal("news") }),
]);
export type Condition = z.infer<typeof conditionSchema>;
export const CONDITION_TYPES = conditionSchema.options.map((o) => o.shape.type.value);

export function describe(c: Condition) {
  switch (c.type) {
    case "price_above": return `price at or above ${c.value}`;
    case "price_below": return `price at or below ${c.value}`;
    case "change_pct": return `daily move of ${c.value}% or more`;
    case "rsi_above": return `RSI at or above ${c.value}`;
    case "rsi_below": return `RSI at or below ${c.value}`;
    case "macd_bullish": return "MACD crosses above its signal";
    case "macd_bearish": return "MACD crosses below its signal";
    case "news": return "new headline mentioning the company";
  }
}

export interface Snapshot {
  price: number;
  changePct: number;
  asOf: Date;
  rsi: number | null;
  /** MACD minus signal for the previous and latest session. */
  macdGap: [number | null, number | null];
}

export const jakartaDay = (d: Date) => new Date(d.getTime() + 7 * 3_600_000).toISOString().slice(0, 10);

/** Returns the message to send, or null. News alerts are handled separately. */
export function evaluate(symbol: string, c: Condition, s: Snapshot, now: Date): string | null {
  const [before, after] = s.macdGap;
  const hit = {
    price_above: () => "value" in c && s.price >= c.value,
    price_below: () => "value" in c && s.price <= c.value,
    // A move from an earlier session is not "today's" move.
    change_pct: () => "value" in c && jakartaDay(s.asOf) === jakartaDay(now) && Math.abs(s.changePct) >= c.value,
    rsi_above: () => "value" in c && s.rsi !== null && s.rsi >= c.value,
    rsi_below: () => "value" in c && s.rsi !== null && s.rsi <= c.value,
    macd_bullish: () => before !== null && after !== null && before <= 0 && after > 0,
    macd_bearish: () => before !== null && after !== null && before >= 0 && after < 0,
    news: () => false,
  }[c.type]();
  return hit ? `${symbol}: ${describe(c)} (price ${s.price}, data as of ${jakartaDay(s.asOf)})` : null;
}

/** Due once per Jakarta day, at or after the set time. */
export function isDue(s: { time: string; weekdaysOnly: boolean; lastRunDay: string | null }, now: Date) {
  const local = new Date(now.getTime() + 7 * 3_600_000);
  const weekend = local.getUTCDay() === 0 || local.getUTCDay() === 6;
  return !(s.weekdaysOnly && weekend) && s.lastRunDay !== jakartaDay(now) && local.toISOString().slice(11, 16) >= s.time;
}
