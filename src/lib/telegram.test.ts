import assert from "node:assert/strict";
import { test } from "node:test";
import { parseCommand } from "./telegram.ts";

test("separates commands from questions", () => {
  assert.deepEqual(parseCommand("/berita@MyBot bbca"), ["berita", "bbca"]);
  assert.deepEqual(parseCommand("/cek"), ["cek", ""]);
  assert.equal(parseCommand("harga /cek berapa?"), null);
});
