import { test } from "node:test";
import assert from "node:assert/strict";
import { breadth, movers } from "./analytics.ts";

const q = (symbol: string, change: number, volume: number | null) => ({
  symbol, name: symbol, price: 100, change, changePct: change, volume, asOf: new Date(0),
});
const quotes = [q("A", 2, 10), q("B", -3, null), q("C", 0, 30), q("D", -1, 20), q("E", 5, 5)];

test("breadth counts each direction", () => {
  assert.deepEqual(breadth(quotes), { advancers: 2, decliners: 2, unchanged: 1 });
});

test("movers are ranked and never mix directions", () => {
  const m = movers(quotes);
  assert.deepEqual(m.gainers.map((x) => x.symbol), ["E", "A"]);
  assert.deepEqual(m.losers.map((x) => x.symbol), ["B", "D"]);
  assert.deepEqual(m.active.map((x) => x.symbol), ["C", "D", "A", "E"]);
});

test("empty input", () => {
  assert.deepEqual(movers([]), { gainers: [], losers: [], active: [] });
});
