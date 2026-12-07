import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import robots from "../../../../gakumas-tools/app/robots.js";

// Google's robots.txt precedence (which Twitterbot follows): the longest
// matching rule wins, and allow wins a tie.
function allowed(rules, path) {
  let best = { length: -1, allow: true };
  for (const rule of rules) {
    for (const [paths, allow] of [
      [rule.allow, true],
      [rule.disallow, false],
    ]) {
      for (const p of [].concat(paths ?? [])) {
        if (!path.startsWith(p)) continue;
        if (p.length > best.length || (p.length == best.length && allow)) {
          best = { length: p.length, allow };
        }
      }
    }
  }
  return best.allow;
}

test("crawlers may fetch share images but not other API routes", () => {
  const { rules } = robots();
  assert.equal(allowed(rules, "/api/preview?stage=1&cards=1-2"), true);
  assert.equal(allowed(rules, "/api/tier-list-preview?d=S4%3D1"), true);
  assert.equal(allowed(rules, "/api/memory"), false);
  assert.equal(allowed(rules, "/api/loadout"), false);
  assert.equal(allowed(rules, "/ja/simulator"), true);
});

// Every image route a page names as og:image lives under app/api/*preview.
test("crawlers may fetch every preview route", () => {
  const { rules } = robots();
  const dir = new URL("../../../../gakumas-tools/app/api/", import.meta.url);
  const previews = readdirSync(dir).filter((name) => name.endsWith("preview"));
  assert.ok(previews.length >= 4);
  for (const name of previews) {
    assert.equal(allowed(rules, `/api/${name}?id=1`), true, name);
  }
});
