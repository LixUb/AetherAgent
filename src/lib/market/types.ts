import { z } from "zod";

export const RANGES = ["1M", "3M", "6M", "1Y", "5Y"] as const;
export const rangeSchema = z.enum(RANGES).catch("3M");
export type Range = z.infer<typeof rangeSchema>;

export const quoteSchema = z.object({
  symbol: z.string(),
  name: z.string(),
  price: z.number().positive(),
  change: z.number(),
  changePct: z.number(),
  volume: z.number().nonnegative().nullable(),
  asOf: z.date(),
});
export type Quote = z.infer<typeof quoteSchema>;

export const pointSchema = z.object({ date: z.date(), close: z.number().positive() });
export type PricePoint = z.infer<typeof pointSchema>;

export type Freshness = "delayed" | "mock";

export interface Sourced<T> {
  data: T;
  source: string;
  freshness: Freshness;
  fetchedAt: Date;
}

export interface MarketProvider {
  readonly source: string;
  readonly freshness: Freshness;
  getIndex(): Promise<Quote>;
  getIndexHistory(range: Range): Promise<PricePoint[]>;
  /** Symbols without usable data are omitted, never filled in. */
  getQuotes(symbols: readonly string[]): Promise<Quote[]>;
}
