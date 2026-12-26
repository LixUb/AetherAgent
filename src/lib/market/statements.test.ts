import { test } from "node:test";
import assert from "node:assert/strict";
import { mergeStatements } from "./statements.ts";

const date = new Date("2025-12-31T00:00:00Z");

test("merges the three statements and falls back to alternative names", () => {
  const [row, ...rest] = mergeStatements([
    [{ date, operatingRevenue: 10, netIncome: 2 }],
    [{ date, totalAssets: 50 }],
    [{ date, cashFlowFromContinuingOperatingActivities: 3 }],
  ]);
  assert.equal(rest.length, 0);
  assert.deepEqual([row.revenue, row.netIncome, row.totalAssets, row.operatingCashFlow, row.equity], [10, 2, 50, 3, null]);
});

test("periods are sorted and rows without a date ignored", () => {
  const out = mergeStatements([[{ date, totalRevenue: 2 }, { date: new Date("2024-12-31"), totalRevenue: 1 }, { totalRevenue: 9 }]]);
  assert.deepEqual(out.map((s) => s.revenue), [1, 2]);
});
