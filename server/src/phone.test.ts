import test from "node:test";
import assert from "node:assert/strict";
import { normalizePhone } from "./phone.js";
test("Indian formats", () => {
  for (const v of ["9876543210", "+91 98765 43210", "919876543210", "09876543210", "0091-98765-43210", "(91) 98765-43210"]) assert.equal(normalizePhone(v), "919876543210", v);
});
test("other countries keep their code", () => assert.equal(normalizePhone("+44 7911 123456"), "447911123456"));
test("rejects junk", () => { for (const v of ["", "abc", "12345", "5876543210", null, "+0123456789012"]) assert.equal(normalizePhone(v), null, String(v)); });
