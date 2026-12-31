import test from "node:test";
import assert from "node:assert/strict";
import { parseTemplates, unsupportedReason } from "./metaTemplates.js";

const sample = [
  { name: "hello_world", language: "en_US", status: "APPROVED", category: "UTILITY", components: [{ type: "HEADER", format: "TEXT", text: "Hello World" }, { type: "BODY", text: "Welcome." }, { type: "FOOTER", text: "Test" }] },
  { name: "offer", language: "en", status: "APPROVED", category: "MARKETING", components: [{ type: "HEADER", format: "IMAGE" }, { type: "BODY", text: "Hi {{1}}, save {{2}}. {{1}} again" }, { type: "BUTTONS", buttons: [{ type: "QUICK_REPLY", text: "Stop" }] }] },
  { name: "pending_one", language: "en", status: "PENDING", category: "MARKETING", components: [] },
  { name: "track", language: "en", status: "APPROVED", category: "UTILITY", components: [{ type: "BODY", text: "x" }, { type: "BUTTONS", buttons: [{ type: "URL", text: "Track", url: "https://a.com/{{1}}" }] }] },
];
test("keeps approved only, counts distinct variables", () => {
  const r = parseTemplates(sample);
  assert.deepEqual(r.map(t => t.name), ["hello_world", "offer", "track"]);
  assert.equal(r.find(t => t.name === "offer")!.body_params, 2);
  assert.equal(r.find(t => t.name === "offer")!.header_format, "IMAGE");
  assert.deepEqual(r.find(t => t.name === "offer")!.buttons, ["Stop"]);
});
test("flags templates this app cannot send", () => {
  const r = parseTemplates(sample);
  assert.equal(unsupportedReason(r.find(t => t.name === "hello_world")!), null);
  assert.match(unsupportedReason(r.find(t => t.name === "track")!)!, /button/);
});
test("handles empty input", () => assert.deepEqual(parseTemplates(undefined as any), []));
