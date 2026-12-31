import test from "node:test";
import assert from "node:assert/strict";
import { sendWithRetry, isRetryable, finalStatus } from "./send.js";

const resp = (status: number, body: any, headers: Record<string, string> = {}) => ({
  ok: status < 300, status, headers: { get: (n: string) => headers[n.toLowerCase()] ?? null }, json: async () => body,
});
const mk = (responses: any[]) => { let i = 0; const sleeps: number[] = []; return { sleeps, deps: { fetchFn: async () => { const r = responses[i++]; if (r instanceof Error) throw r; return r; }, sleep: async (ms: number) => { sleeps.push(ms); } }, calls: () => i }; };

test("success first try", async () => {
  const m = mk([resp(200, { messages: [{ id: "wamid.1" }] })]);
  const r = await sendWithRetry(m.deps, "u", {});
  assert.deepEqual(r, { ok: true, messageId: "wamid.1", attempts: 1 });
});
test("rate limit retried then succeeds, backoff grows", async () => {
  const m = mk([resp(429, { error: { code: 130429 } }), resp(500, {}), resp(200, { messages: [{ id: "w2" }] })]);
  const r: any = await sendWithRetry(m.deps, "u", {}, { baseDelayMs: 100 });
  assert.equal(r.ok, true); assert.equal(r.attempts, 3); assert.deepEqual(m.sleeps, [100, 400]);
});
test("Retry-After honoured", async () => {
  const m = mk([resp(429, { error: { code: 4 } }, { "retry-after": "2" }), resp(200, { messages: [{ id: "w" }] })]);
  await sendWithRetry(m.deps, "u", {});
  assert.deepEqual(m.sleeps, [2000]);
});
test("permanent error is not retried", async () => {
  const m = mk([resp(400, { error: { code: 131026, message: "Receiver not on WhatsApp" } })]);
  const r: any = await sendWithRetry(m.deps, "u", {});
  assert.equal(r.ok, false); assert.equal(r.retryable, false); assert.equal(r.code, "131026"); assert.equal(m.calls(), 1);
});
test("gives up after max attempts", async () => {
  const m = mk([resp(503, {}), resp(503, {}), resp(503, {})]);
  const r: any = await sendWithRetry(m.deps, "u", {}, { maxAttempts: 3, baseDelayMs: 1 });
  assert.equal(r.ok, false); assert.equal(r.attempts, 3); assert.equal(r.retryable, true);
});
test("network error retried", async () => {
  const m = mk([new Error("ECONNRESET"), resp(200, { messages: [{ id: "w" }] })]);
  const r: any = await sendWithRetry(m.deps, "u", {}, { baseDelayMs: 1 });
  assert.equal(r.ok, true); assert.equal(r.attempts, 2);
});
test("isRetryable", () => { assert.equal(isRetryable(400, 131026), false); assert.equal(isRetryable(400, 130429), true); });
test("finalStatus", () => {
  assert.equal(finalStatus({ queued: 1, sending: 0, accepted: 5, failed: 0, other: 0 }), "processing");
  assert.equal(finalStatus({ queued: 0, sending: 0, accepted: 5, failed: 2, other: 0 }), "completed");
  assert.equal(finalStatus({ queued: 0, sending: 0, accepted: 0, failed: 3, other: 0 }), "failed");
  assert.equal(finalStatus({ queued: 0, sending: 0, accepted: 0, failed: 0, other: 0 }), "completed");
});
