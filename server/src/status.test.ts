import test from "node:test";
import assert from "node:assert/strict";
import { overwritable, statusError, isKnownStatus } from "./status.js";

test("read can overwrite delivered but delivered cannot overwrite read", () => {
  assert.ok(overwritable("read").includes("delivered"));
  assert.ok(!overwritable("delivered").includes("read"));
  assert.ok(!overwritable("sent").includes("delivered"));
});
test("failed only overwrites in-flight statuses", () => {
  assert.deepEqual(overwritable("failed"), ["sending", "accepted", "sent"]);
});
test("unknown statuses are ignored", () => {
  assert.equal(isKnownStatus("deleted"), false);
  assert.deepEqual(overwritable("deleted"), []);
});
test("statusError extracts Meta error", () => {
  const r = statusError({ errors: [{ code: 131026, title: "Message undeliverable", error_data: { details: "Recipient not on WhatsApp" } }] });
  assert.equal(r.code, "131026");
  assert.match(r.message!, /not on WhatsApp/);
  assert.deepEqual(statusError({}), { code: null, message: null });
});
