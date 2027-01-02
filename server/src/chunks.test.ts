import { test } from "node:test";
import assert from "node:assert/strict";
import { chunks } from "./chunks.js";

test("splits 967 ids into 10 chunks of at most 100, keeping order and every id", () => {
  const ids = Array.from({ length: 967 }, (_, i) => String(i));
  const parts = chunks(ids);
  assert.equal(parts.length, 10);
  assert.ok(parts.every(p => p.length <= 100));
  assert.deepEqual(parts.flat(), ids);
});
test("empty list gives no chunks", () => assert.deepEqual(chunks([]), []));
