import { test } from "node:test";
import assert from "node:assert/strict";
import { screen, type ScreenRow } from "./screener.ts";

const row = (symbol: string, per: number | null) =>
  ({ fundamentals: { symbol, name: symbol, per }, technicals: null }) as unknown as ScreenRow;
const rows = [row("AAAA", 20), row("BBBB", null), row("CCCC", -3), row("DDDD", 8)];
const symbols = (r: ScreenRow[]) => r.map((x) => x.fundamentals.symbol);

test("missing and negative PER never pass a max PER filter", () => {
  assert.deepEqual(symbols(screen(rows, { maxPer: 25 })), ["AAAA", "DDDD"]);
});

test("missing values sort last in both directions", () => {
  assert.deepEqual(symbols(screen(rows, { sort: "per", dir: "asc" })), ["CCCC", "DDDD", "AAAA", "BBBB"]);
  assert.deepEqual(symbols(screen(rows, { sort: "per" })), ["AAAA", "DDDD", "CCCC", "BBBB"]);
});
