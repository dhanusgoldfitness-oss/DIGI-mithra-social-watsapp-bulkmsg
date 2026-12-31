import test from "node:test";
import assert from "node:assert/strict";
import { buildComponents, countBodyParams, cleanText } from "./template.js";

test("name param with fallback", () => {
  const c: any = buildComponents([{ source: "contact_name", fallback: "there" }], { display_name: "  " });
  assert.equal(c[0].parameters[0].text, "there");
});
test("a contact with no name and no fallback is greeted as 'there'", () => {
  const c: any = buildComponents([{ source: "contact_name" }], { display_name: "" });
  assert.equal(c[0].parameters[0].text, "there");
});
test("a real name always wins over the fallback", () => {
  const c: any = buildComponents([{ source: "contact_name", fallback: "friend" }], { display_name: "Ravi" });
  assert.equal(c[0].parameters[0].text, "Ravi");
});
test("header media plus body", () => {
  const c: any = buildComponents([{ source: "static", value: "20%" }], { display_name: "Ravi" }, { url: "https://x.test/a.jpg", type: "image" });
  assert.equal(c[0].type, "header");
  assert.equal(c[0].parameters[0].image.link, "https://x.test/a.jpg");
  assert.equal(c[1].parameters[0].text, "20%");
});
test("no params gives empty components", () => {
  assert.deepEqual(buildComponents([], {}), []);
});
test("cleanText collapses whitespace", () => {
  assert.equal(cleanText("a\nb\t c      d"), "a b c d");
});
test("countBodyParams", () => {
  assert.equal(countBodyParams("Hi {{1}}, save {{2}} at {{1}}"), 2);
  assert.equal(countBodyParams("No vars"), 0);
});

import { metaLanguageCode } from "./template.js";
test("metaLanguageCode prefers explicit code", () => {
  assert.equal(metaLanguageCode({ template_language_code: "en_US", language: "en" }), "en_US");
  assert.equal(metaLanguageCode({ template_language_code: null, language: "kn" }), "kn");
});
