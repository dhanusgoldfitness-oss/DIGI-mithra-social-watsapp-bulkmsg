import test from "node:test";
import assert from "node:assert/strict";
import { bodyOf, isOptOut, receivedAt } from "./inbound.js";

test("reads text, button taps and list picks", () => {
  assert.equal(bodyOf({ type: "text", text: { body: "Hi" } }), "Hi");
  assert.equal(bodyOf({ type: "button", button: { text: "Stop promotions", payload: "x" } }), "Stop promotions");
  assert.equal(bodyOf({ type: "interactive", interactive: { button_reply: { title: "Yes" } } }), "Yes");
  assert.equal(bodyOf({ type: "image", image: { caption: "my receipt" } }), "my receipt");
  assert.equal(bodyOf({ type: "image", image: {} }), "[image]");
  assert.equal(bodyOf({ type: "reaction", reaction: { emoji: "👍" } }), "");
});
test("opt-out detection is whole-message only", () => {
  for (const t of ["STOP", " stop ", "Stop.", "Stop promotions", "UNSUBSCRIBE", "opt  out"]) assert.equal(isOptOut(t), true, t);
  for (const t of ["Please don't stop my membership", "stopping by tomorrow", "", "Hello"]) assert.equal(isOptOut(t), false, t);
});
test("timestamp parsing", () => {
  assert.equal(receivedAt({ timestamp: "1798700000" }), new Date(1798700000 * 1000).toISOString());
  assert.ok(!Number.isNaN(Date.parse(receivedAt({}))));
});
