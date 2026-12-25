import { test } from "node:test";
import assert from "node:assert/strict";
import { bollinger, ema, macd, rsi, sma, supportResistance, trend } from "./indicators.ts";

const near = (a: number | null | undefined, b: number) => assert.ok(a != null && Math.abs(a - b) < 1e-6, `${a} != ${b}`);
const up = Array.from({ length: 250 }, (_, i) => 100 + i);

test("sma and ema", () => {
  assert.deepEqual(sma([1, 2, 3, 4], 2), [null, 1.5, 2.5, 3.5]);
  assert.deepEqual(ema([1, 2, 3, 4], 3), [null, null, 2, 3]);
});

test("rsi extremes, flat series and warm-up", () => {
  near(rsi(up).at(-1), 100);
  near(rsi([...up].reverse()).at(-1), 0);
  near(rsi(Array(20).fill(5)).at(-1), 50);
  assert.equal(rsi(up)[13], null);
  // +1, -1 over period 2
  near(rsi([1, 2, 1], 2)[2], 50);
});

test("macd of a straight line settles at (26-12)/2", () => {
  const m = macd(up);
  near(m.line.at(-1), 7);
  near(m.signal.at(-1), 7);
  assert.equal(m.line[24], null);
  assert.equal(m.signal[32], null);
  assert.notEqual(m.signal[33], null);
});

test("bollinger uses population deviation", () => {
  const b = bollinger([1, 3], 2, 2);
  near(b.upper[1], 4);
  near(b.lower[1], 0);
});

test("trend and swing levels", () => {
  assert.equal(trend(up), "up");
  assert.equal(trend(up.slice(0, 100)), "unknown");
  const bars = [10, 11, 12, 15, 12, 11, 10, 7, 10, 11, 12].map((v) => ({ high: v, low: v, close: v }));
  assert.deepEqual(supportResistance(bars), { support: 7, resistance: 15 });
});
