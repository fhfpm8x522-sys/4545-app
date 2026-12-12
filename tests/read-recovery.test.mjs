import test from "node:test";
import assert from "node:assert/strict";
import { userError } from "../src/lib/user-errors.mjs";
import { retryRead } from "../src/lib/retry-read.mjs";
test("permanent failures and rate limits do not repeat", () => {
  for (const status of [400, 401, 403, 404, 409, 413, 429])
    assert.equal(retryRead(0, { status }), false);
  assert.equal(retryRead(0, { name: "AbortError" }), false);
  assert.equal(retryRead(0, { status: 503 }), true);
  assert.equal(retryRead(2, { status: 503 }), false);
});
test("server errors give safe next steps", () => {
  for (const status of [408, 409, 500, 502, 503, 504]) {
    const result = userError({ status, message: "private-token" });
    assert.doesNotMatch(result, /private-token/);
    assert.match(result, /רענן/);
  }
});
