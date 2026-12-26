import { test } from "node:test";
import assert from "node:assert/strict";
import { isLocal } from "./agent/local.ts";
import { securityHeaders } from "./security.ts";

const req = (host: string, origin?: string) =>
  ({ headers: new Headers({ host, ...(origin ? { origin } : {}) }) }) as Request;

test("agent only answers same-origin requests on this machine", () => {
  assert.ok(isLocal(req("localhost:3000", "http://localhost:3000")));
  assert.ok(isLocal(req("127.0.0.1:3000")));
  assert.ok(!isLocal(req("localhost:3000", "http://evil.example")));
  assert.ok(!isLocal(req("evil.example", "http://evil.example")));
  assert.ok(!isLocal(req("localhost.evil.example")));
  assert.ok(!isLocal(req("localhost:3000", "null")));
});

test("eval is only allowed in development", () => {
  const csp = (dev: boolean) => securityHeaders(dev)[0].value;
  assert.match(csp(true), /unsafe-eval/);
  assert.doesNotMatch(csp(false), /unsafe-eval/);
});
