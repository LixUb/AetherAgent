import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluate, isDue, type Snapshot } from "./alerts.ts";
import { hashPassword, verifyPassword } from "./auth/password.ts";
import { analyzePortfolio } from "./portfolio.ts";

test("password hashes are salted and verifiable", async () => {
  const a = await hashPassword("correct horse");
  assert.notEqual(a, await hashPassword("correct horse"));
  assert.ok(await verifyPassword("correct horse", a));
  assert.ok(!(await verifyPassword("wrong horse", a)));
  assert.ok(!(await verifyPassword("x", "garbage")));
});

test("portfolio totals, weights and unpriced holdings", () => {
  const p = analyzePortfolio(
    [{ symbol: "AAAA", shares: 100, averagePrice: 10 }, { symbol: "BBBB", shares: 100, averagePrice: 10 }, { symbol: "CCCC", shares: 100, averagePrice: 10 }],
    new Map([["AAAA", { price: 30, sector: "Fin" }], ["BBBB", { price: 10, sector: "Fin" }]]),
  );
  assert.equal(p.value, 4000);
  assert.equal(p.pnl, 2000);
  assert.equal(p.unpriced, 1);
  assert.equal(p.rows[0].weight, 0.75);
  assert.equal(p.rows[2].value, null);
  assert.equal(p.warnings.length, 2);
  assert.equal(analyzePortfolio([], new Map()).pnlPct, null);
});

const now = new Date("2026-12-28T03:00:00Z"); // Monday 10:00 WIB
const snap: Snapshot = { price: 100, changePct: -6, asOf: now, rsi: 25, macdGap: [-1, 1] };

test("alert conditions", () => {
  assert.ok(evaluate("A", { type: "price_below", value: 100 }, snap, now));
  assert.equal(evaluate("A", { type: "price_above", value: 101 }, snap, now), null);
  assert.ok(evaluate("A", { type: "change_pct", value: 5 }, snap, now));
  assert.equal(evaluate("A", { type: "change_pct", value: 5 }, { ...snap, asOf: new Date("2026-12-25T09:00:00Z") }, now), null);
  assert.ok(evaluate("A", { type: "rsi_below", value: 30 }, snap, now));
  assert.equal(evaluate("A", { type: "rsi_above", value: 70 }, { ...snap, rsi: null }, now), null);
  assert.ok(evaluate("A", { type: "macd_bullish" }, snap, now));
  assert.equal(evaluate("A", { type: "macd_bearish" }, snap, now), null);
});

test("schedules run once a day after their time, in Jakarta", () => {
  const s = { time: "09:30", weekdaysOnly: true, lastRunDay: null };
  assert.ok(isDue(s, now));
  assert.ok(!isDue({ ...s, time: "10:01" }, now));
  assert.ok(!isDue({ ...s, lastRunDay: "2026-12-28" }, now));
  assert.ok(!isDue(s, new Date("2026-12-27T03:00:00Z"))); // Sunday
  assert.ok(isDue({ ...s, weekdaysOnly: false }, new Date("2026-12-27T03:00:00Z")));
});
