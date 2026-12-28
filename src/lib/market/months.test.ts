import assert from "node:assert/strict";
import { test } from "node:test";
import { lastMonths } from "./indicators.ts";

test("counts calendar months, not sessions", () => {
  const bars = ["2026-09-25", "2026-09-28", "2026-12-28"].map((date) => ({ date }));
  assert.deepEqual(lastMonths(bars, 3).map((b) => b.date), ["2026-09-28", "2026-12-28"]);
  assert.deepEqual(lastMonths([], 3), []);
});
