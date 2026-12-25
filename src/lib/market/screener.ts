import type { Technicals } from "./indicators.ts";
import type { Fundamentals } from "./types.ts";

export interface ScreenRow {
  fundamentals: Fundamentals;
  technicals: Technicals | null;
}

export interface Filters {
  q?: string; sector?: string; industry?: string;
  maxPer?: number; maxPbv?: number; minRoe?: number; minYield?: number; maxDer?: number;
  /** IDR trillion */
  minCap?: number;
  maxRsi?: number; minRsi?: number;
  trend?: string; aboveMa?: "ma50" | "ma200";
  sort?: SortKey; dir?: "asc" | "desc";
}

export const SORT_KEYS = ["symbol", "price", "changePct", "marketCap", "per", "pbv", "roe", "dividendYield", "rsi"] as const;
export type SortKey = (typeof SORT_KEYS)[number];

const atMost = (v: number | null | undefined, max?: number) => max === undefined || (v != null && v <= max);
const atLeast = (v: number | null | undefined, min?: number) => min === undefined || (v != null && v >= min);

/** A row with a missing value fails any filter on that value. */
export function screen(rows: readonly ScreenRow[], f: Filters): ScreenRow[] {
  const needle = f.q?.trim().toLowerCase();
  const out = rows.filter(({ fundamentals: x, technicals: t }) =>
    (!needle || x.symbol.toLowerCase().includes(needle) || x.name.toLowerCase().includes(needle)) &&
    (!f.sector || x.sector === f.sector) &&
    (!f.industry || x.industry === f.industry) &&
    // Negative PER/PBV is not "cheap".
    atMost(x.per, f.maxPer) && (f.maxPer === undefined || x.per! > 0) &&
    atMost(x.pbv, f.maxPbv) && (f.maxPbv === undefined || x.pbv! > 0) &&
    atLeast(x.roe, f.minRoe) && atLeast(x.dividendYield, f.minYield) && atMost(x.der, f.maxDer) &&
    atLeast(x.marketCap, f.minCap === undefined ? undefined : f.minCap * 1e12) &&
    atMost(t?.rsi, f.maxRsi) && atLeast(t?.rsi, f.minRsi) &&
    (!f.trend || t?.trend === f.trend) &&
    (!f.aboveMa || (t?.close != null && t[f.aboveMa] != null && t.close > t[f.aboveMa]!)),
  );
  const key = f.sort ?? "symbol";
  const sign = (f.dir ?? (key === "symbol" ? "asc" : "desc")) === "asc" ? 1 : -1;
  const value = (r: ScreenRow) => (key === "rsi" ? r.technicals?.rsi ?? null : r.fundamentals[key]);
  return out.sort((a, b) => {
    const x = value(a);
    const y = value(b);
    if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1; // missing last
    return sign * (typeof x === "string" ? x.localeCompare(y as string) : x - (y as number));
  });
}
