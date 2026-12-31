import test from "node:test";
import assert from "node:assert/strict";
import { summarize } from "./analytics.js";

const r = (campaign_id: string, status: string, id: string | null, day = "2027-01-02", extra: object = {}) => ({ campaign_id, status, provider_message_id: id, error_code: null, error_message: null, created_at: `${day}T10:00:00Z`, ...extra });
const camps = [{ id: "A", name: "Live", template_name: "t", created_at: "2027-01-02T09:00:00Z" }, { id: "B", name: "Dry", template_name: "t", created_at: "2027-01-01T09:00:00Z" }];

test("dry-run campaigns are hidden and counted", () => {
  const s = summarize([r("A", "read", "wamid.1"), r("B", "accepted", "dry-run-1"), r("B", "accepted", "dry-run-2")], camps);
  assert.equal(s.totals.recipients, 1); assert.equal(s.hidden_test_campaigns, 1); assert.deepEqual(s.campaigns.map(c => c.name), ["Live"]);
});
test("funnel is cumulative: read counts as delivered and sent", () => {
  const s = summarize([r("A", "read", "w1"), r("A", "delivered", "w2"), r("A", "sent", "w3"), r("A", "failed", null, "2027-01-02", { error_code: "131026", error_message: "Not on WhatsApp" }), r("A", "suppressed", null)], camps);
  assert.deepEqual([s.totals.recipients, s.totals.sent, s.totals.delivered, s.totals.read, s.totals.failed, s.totals.suppressed], [5, 3, 2, 1, 1, 1]);
  assert.equal(s.failures[0].reason, "131026: Not on WhatsApp");
});
test("daily series counts only sent messages, in date order", () => {
  const s = summarize([r("A", "sent", "w1", "2027-01-03"), r("A", "sent", "w2", "2027-01-02"), r("A", "failed", null, "2027-01-02")], camps);
  assert.deepEqual(s.daily, [{ date: "2027-01-02", sent: 1 }, { date: "2027-01-03", sent: 1 }]);
});
test("empty input is safe", () => { const s = summarize([], []); assert.equal(s.totals.recipients, 0); assert.deepEqual(s.campaigns, []); });
