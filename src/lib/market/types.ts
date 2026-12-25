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
  /** Daily bars, oldest first. */
  getBars(symbol: string): Promise<Bar[]>;
  getFundamentals(symbol: string): Promise<Fundamentals>;
  /** Annual, oldest first. */
  getStatements(symbol: string): Promise<Statement[]>;
}

export const barSchema = z.object({
  date: z.date(),
  open: z.number().positive(),
  high: z.number().positive(),
  low: z.number().positive(),
  close: z.number().positive(),
  volume: z.number().nonnegative(),
});
export type Bar = z.infer<typeof barSchema>;

/** Invalid or absent values become null and are shown as "n/a". */
const num = z.number().finite().nullable().catch(null);

export const fundamentalsSchema = z.object({
  symbol: z.string(),
  name: z.string(),
  sector: z.string().nullable(),
  industry: z.string().nullable(),
  price: z.number().positive(),
  changePct: z.number(),
  volume: num,
  marketCap: num,
  high52: num,
  low52: num,
  per: num,
  pbv: num,
  eps: num,
  /** Ratios below are fractions (0.15 = 15%), except der and currentRatio (times). */
  roe: num,
  roa: num,
  der: num,
  currentRatio: num,
  dividendYield: num,
  revenueGrowth: num,
  earningsGrowth: num,
  operatingCashFlow: num,
  freeCashFlow: num,
  currency: z.string(),
  financialCurrency: z.string().nullable(),
  asOf: z.date(),
});
export type Fundamentals = z.infer<typeof fundamentalsSchema>;

export const statementSchema = z.object({
  date: z.date(),
  revenue: num,
  netIncome: num,
  totalAssets: num,
  equity: num,
  totalDebt: num,
  operatingCashFlow: num,
  freeCashFlow: num,
});
export type Statement = z.infer<typeof statementSchema>;
