import { statementSchema, type Statement } from "./types.ts";

export type RawRow = Record<string, unknown> & { date?: unknown };

/** First name that holds a number. Some companies only report the alternative. */
const pick = (row: RawRow, ...names: string[]) => names.map((n) => row[n]).find((v) => typeof v === "number") ?? null;

/** Joins income statement, balance sheet and cash flow rows by period date. */
export function mergeStatements(groups: readonly RawRow[][]): Statement[] {
  const byDay = new Map<string, RawRow>();
  for (const row of groups.flat()) {
    if (!(row.date instanceof Date)) continue;
    const day = row.date.toISOString().slice(0, 10);
    byDay.set(day, { ...byDay.get(day), ...row });
  }
  return [...byDay.values()]
    .flatMap((x) => {
      const s = statementSchema.safeParse({
        date: x.date,
        revenue: pick(x, "totalRevenue", "operatingRevenue"),
        netIncome: pick(x, "netIncome", "netIncomeCommonStockholders"),
        totalAssets: pick(x, "totalAssets"),
        equity: pick(x, "stockholdersEquity", "commonStockEquity"),
        totalDebt: pick(x, "totalDebt"),
        operatingCashFlow: pick(x, "operatingCashFlow", "cashFlowFromContinuingOperatingActivities"),
        freeCashFlow: pick(x, "freeCashFlow"),
      });
      return s.success ? [s.data] : [];
    })
    .sort((a, b) => a.date.getTime() - b.date.getTime());
}
