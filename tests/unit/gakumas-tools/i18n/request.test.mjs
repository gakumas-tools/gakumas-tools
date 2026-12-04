import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { routing } from "../../../../gakumas-tools/i18n/routing.js";

// request.js loads messages/<locale>.json with no fallback, so a key
// missing from a locale shows on the site as the raw key
// ("TurnOrder.vocalShort"). Every locale must have every en.json key.
const dir = new URL("../../../../gakumas-tools/messages/", import.meta.url);
const read = (locale) =>
  JSON.parse(readFileSync(new URL(`${locale}.json`, dir), "utf8"));

function missingKeys(base, other, path = []) {
  const missing = [];
  for (const [key, value] of Object.entries(base)) {
    const at = [...path, key];
    if (!other || !(key in other)) missing.push(at.join("."));
    else if (value && typeof value == "object" && !Array.isArray(value))
      missing.push(...missingKeys(value, other[key], at));
  }
  return missing;
}

const en = read("en");

test("routing lists en and other locales", () => {
  assert.ok(routing.locales.includes("en"));
  assert.ok(routing.locales.length > 1);
});

for (const locale of routing.locales.filter((l) => l != "en")) {
  test(`messages/${locale}.json has every en.json key`, () => {
    assert.deepEqual(missingKeys(en, read(locale)), []);
  });
}
