import test from "node:test";
import assert from "node:assert/strict";
import { gymFields } from "./gym.js";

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
