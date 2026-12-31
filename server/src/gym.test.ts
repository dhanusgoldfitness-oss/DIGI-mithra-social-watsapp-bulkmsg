import test from "node:test";
import assert from "node:assert/strict";
import { gymFields, sortByGymId } from "./gym.js";

test("reads the gym sheet's own column names", () => {
  const o = gymFields({ "Member Id": " 790 ", "Plan Name": "Silver PT 3 months ", "Plan Amount": "11,999", Paid: "10000", "Pending Amount": "0", "Purchase Date": "2023-01-09" });
  assert.deepEqual(o, { gym_member_id: "790", plan_name: "Silver PT 3 months", plan_amount: 11999, paid_amount: 10000, pending_amount: 0, purchase_date: "2023-01-09" });
});
test("reads the dashboard's own column names", () => {
  assert.deepEqual(gymFields({ member_id: "12", plan_name: "Gold", plan_amount: 4500, paid_amount: "4500", pending_amount: "", purchase_date: "" }), { gym_member_id: "12", plan_name: "Gold", plan_amount: 4500, paid_amount: 4500 });
});
test("leaves out blanks and bad numbers, so old files still import", () => {
  assert.deepEqual(gymFields({ name: "A", phone: "1" }), {});
  assert.deepEqual(gymFields({ "Plan Amount": "abc", Paid: "-5", "Pending Amount": "99999999999" }), {});
});

import { existingContactUpdates } from "./gym.js";
test("re-import updates only details on contacts that already existed", () => {
  const valid = [
    { owner_id: "o", phone_e164: "919800000001", display_name: "A", language: "kn", whatsapp_opt_in: true, consent_source: "x", consent_at: "t", gym_member_id: "7", plan_name: "Gold", plan_amount: 100, membership_expires_on: "2027-01-01" },
    { owner_id: "o", phone_e164: "919800000002", display_name: "B", whatsapp_opt_in: true, consent_source: "x", consent_at: "t", gym_member_id: "8" },
    { owner_id: "o", phone_e164: "919800000003", display_name: "C", whatsapp_opt_in: true, consent_source: "x", consent_at: "t" },
  ];
  const ups = existingContactUpdates(valid, new Set(["919800000002"]));
  assert.deepEqual(ups, [
    { phone: "919800000001", details: { display_name: "A", gym_member_id: "7", plan_name: "Gold", plan_amount: 100, membership_expires_on: "2027-01-01" } },
    { phone: "919800000003", details: { display_name: "C" } },
  ]);
  for (const u of ups) for (const k of ["whatsapp_opt_in", "consent_source", "consent_at", "language", "owner_id"]) assert.equal(k in u.details, false);
});

test("gym IDs sort as numbers, blanks last", () => {
  const rows = [
    { id: "a", gym_member_id: "10" }, { id: "b", gym_member_id: "2" }, { id: "c", gym_member_id: null },
    { id: "d", gym_member_id: "1" }, { id: "e", gym_member_id: "100" }, { id: "f", gym_member_id: "A7" },
  ];
  assert.deepEqual(sortByGymId(rows).map(r => r.id), ["d", "b", "a", "e", "f", "c"]);
});
