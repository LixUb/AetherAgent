import assert from "node:assert/strict";
import { test } from "node:test";
import { signals } from "./signals.ts";

const now = new Date("2026-12-28T09:00:00Z");
const base = { price: 900, changePct: -4, asOf: now, rsi: 25, macdGap: [1, -1] as [number, number] };

test("reports moves, indicators and holding losses, once per period", () => {
  const keys = signals("BBCA", base, 1000, now).map((s) => s.key);
  assert.deepEqual(keys, [
    "/stocks/BBCA#move-2026-12-28", "/stocks/BBCA#rsi-low-2026-12-28",
    "/stocks/BBCA#macd-down-2026-12-28", "/stocks/BBCA#loss-2026-12",
  ]);
  assert.equal(signals("BBCA", { ...base, changePct: 0, rsi: 50, macdGap: [1, 1] }, null, now).length, 0);
});

test("stays quiet without a quote from today", () => {
  assert.equal(signals("BBCA", { ...base, asOf: new Date("2026-12-23T09:00:00Z") }, 1000, now).length, 0);
});
