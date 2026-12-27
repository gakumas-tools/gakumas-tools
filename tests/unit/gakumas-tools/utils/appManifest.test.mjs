import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  appManifest,
  shortName,
} from "../../../../gakumas-tools/utils/appManifest.js";

const messages = (locale) =>
  JSON.parse(
    fs.readFileSync(
      new URL(`../../../../gakumas-tools/messages/${locale}.json`, import.meta.url),
    ),
  );

test("the home-screen name is the site's name in that language", () => {
  assert.equal(shortName(messages("ja").metadata.title), "学マスツール");
  assert.equal(shortName(messages("ko").metadata.title), "학원마스 툴");
  assert.equal(shortName(messages("zh-Hans").metadata.title), "学园偶像大师工具站");
  assert.equal(shortName(messages("en").metadata.title), "Gakumas Tools");
  // A page's title ends with the site's, so its last part is the site name.
  assert.equal(shortName("藤田 ことね | Pアイドル - Gakumas Tools - 学マスツール"), "学マスツール");
});

test("the installed app opens on the simulator in its language", () => {
  const ja = appManifest("ja", "Gakumas Tools - 学マスツール");
  assert.equal(ja.start_url, "/simulator");
  assert.equal(ja.id, "/simulator");
  assert.equal(ja.short_name, "学マスツール");
  assert.equal(ja.display, "standalone");
  assert.equal(appManifest("en", "Gakumas Tools").start_url, "/en/simulator");
});

test("every icon the manifest names is in public/", () => {
  for (const icon of appManifest("ja", "x").icons) {
    const file = new URL(`../../../../gakumas-tools/public${icon.src}`, import.meta.url);
    assert.ok(fs.existsSync(file), icon.src);
  }
  assert.ok(appManifest("ja", "x").icons.some((i) => i.purpose === "maskable"));
});
