import test from "node:test";
import assert from "node:assert/strict";
import { isAllowedUser, parseAllowed } from "./access.js";

const allowed = parseAllowed(" Balu@Example.com , other@example.com,, ");
test("owner is always allowed", () => assert.equal(isAllowedUser({ id: "o" }, "o", allowed), true));
test("allow-listed confirmed email is allowed, any case", () => assert.equal(isAllowedUser({ id: "x", email: "BALU@example.com", email_confirmed_at: "2027-01-01T00:00:00Z" }, "o", allowed), true));
test("unconfirmed email is refused", () => assert.equal(isAllowedUser({ id: "x", email: "balu@example.com", email_confirmed_at: null }, "o", allowed), false));
test("unlisted email and missing user are refused", () => {
  assert.equal(isAllowedUser({ id: "x", email: "stranger@example.com", email_confirmed_at: "2027-01-01T00:00:00Z" }, "o", allowed), false);
  assert.equal(isAllowedUser(null, "o", allowed), false); assert.equal(isAllowedUser({ id: "x", email: "balu@example.com", email_confirmed_at: "t" }, undefined, allowed), false);
});
test("empty allow-list allows only the owner", () => assert.equal(isAllowedUser({ id: "x", email: "a@b.c", email_confirmed_at: "t" }, "o", parseAllowed(undefined)), false));
