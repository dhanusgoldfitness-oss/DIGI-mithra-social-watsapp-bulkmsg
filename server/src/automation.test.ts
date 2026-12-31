import test from "node:test";
import assert from "node:assert/strict";
import { dueContacts, inSendWindow, isBirthdayToday, istToday } from "./automation.js";
import { parseDate } from "./dates.js";

const c = (o: object) => ({ id: "x", language: "en", whatsapp_opt_in: true, opted_out_at: null, birth_date: null, membership_expires_on: null, ...o });

test("birthday matches month and day, any year", () => {
  assert.equal(isBirthdayToday("1990-03-14", "2027-03-14"), true);
  assert.equal(isBirthdayToday("1990-03-14", "2027-03-15"), false);
  assert.equal(isBirthdayToday("2030-03-14", "2027-03-14"), false);
});
test("29 February birthdays fall on 28 February in common years", () => {
  assert.equal(isBirthdayToday("1992-02-29", "2027-02-28"), true);
  assert.equal(isBirthdayToday("1992-02-29", "2028-02-29"), true);
  assert.equal(isBirthdayToday("1992-02-29", "2028-02-28"), false);
});
test("birthday rule: only opted-in, matching language", () => {
  const r = { kind: "birthday" as const, language: "en" as const, days_before: 0 };
  const d = dueContacts(r, [c({ id: "a", birth_date: "1990-03-14" }), c({ id: "b", birth_date: "1990-03-14", language: "kn" }), c({ id: "d", birth_date: "1990-03-14", whatsapp_opt_in: false }), c({ id: "e", birth_date: "1990-03-14", opted_out_at: "2027-01-01T00:00:00Z" })], "2027-03-14");
  assert.deepEqual(d, [{ id: "a", run_key: "2027" }]);
});
test("audience 'all' reaches every opted-in contact, whatever their language", () => {
  const r = { kind: "birthday" as const, language: "en" as const, days_before: 0, audience: "all" as const };
  const d = dueContacts(r, [c({ id: "a", birth_date: "1990-03-14" }), c({ id: "b", birth_date: "1990-03-14", language: "kn" }), c({ id: "d", birth_date: "1990-03-14", whatsapp_opt_in: false }), c({ id: "e", birth_date: "1990-03-14", language: "kn", opted_out_at: "2027-01-01T00:00:00Z" })], "2027-03-14");
  assert.deepEqual(d.map(x => x.id), ["a", "b"]); // consent and opt-out still apply
});
test("renewal rule fires exactly days_before the expiry and keys on the expiry date", () => {
  const r = { kind: "renewal" as const, language: "en" as const, days_before: 7 };
  const d = dueContacts(r, [c({ id: "a", membership_expires_on: "2027-03-21" }), c({ id: "b", membership_expires_on: "2027-03-22" }), c({ id: "d" })], "2027-03-14");
  assert.deepEqual(d, [{ id: "a", run_key: "2027-03-21" }]);
});
test("India date and send window", () => {
  assert.equal(istToday(new Date("2027-03-13T19:00:00Z")), "2027-03-14"); // 00:30 IST next day
  assert.equal(inSendWindow(new Date("2027-03-14T03:30:00Z")), true);  // 09:00 IST
  assert.equal(inSendWindow(new Date("2027-03-14T15:00:00Z")), false); // 20:30 IST
  assert.equal(inSendWindow(new Date("2027-03-14T20:00:00Z")), false); // 01:30 IST
});
test("date parsing", () => {
  assert.equal(parseDate("2027-01-31"), "2027-01-31"); assert.equal(parseDate("31/01/2027"), "2027-01-31"); assert.equal(parseDate("31-1-2027"), "2027-01-31");
  assert.equal(parseDate(46388), "2027-01-01"); assert.equal(parseDate("31/02/2027"), null); assert.equal(parseDate("soon"), null); assert.equal(parseDate(""), null);
});
