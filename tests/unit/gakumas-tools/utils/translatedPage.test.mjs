import { test } from "node:test";
import assert from "node:assert/strict";
import {
  localeCookie,
  siteLocaleOf,
  translationOf,
} from "../../../../gakumas-tools/utils/translatedPage.js";

const LOCALES = ["en", "ja", "zh-Hans", "ko", "es"];
const of = (lang, className, locale = "en") =>
  translationOf({ lang, className, locale, locales: LOCALES });

test("a page as the site served it isn't translated", () => {
  assert.deepEqual(of("en", ""), { translated: false, target: null });
  assert.deepEqual(of("zh-Hans", "", "zh-Hans"), {
    translated: false,
    target: null,
  });
});

test("Chrome translating /en/ into Japanese points at the Japanese page", () => {
  // As the 12-25 crash report's page was: /en/, lang rewritten to ja.
  assert.deepEqual(of("ja", "translated-ltr"), {
    translated: true,
    target: "ja",
  });
  assert.deepEqual(of("ja", ""), { translated: true, target: "ja" });
  assert.deepEqual(of("ko-KR", "translated-ltr", "ja"), {
    translated: true,
    target: "ko",
  });
});

test("a translation into a language the site lacks is still counted", () => {
  assert.deepEqual(of("fr", "translated-ltr"), {
    translated: true,
    target: null,
  });
  assert.deepEqual(of("zh-TW", "translated-ltr"), {
    translated: true,
    target: null,
  });
});

test("Chrome's class before the lang changes: translated, no target yet", () => {
  assert.deepEqual(of("en", "translated-ltr"), {
    translated: true,
    target: null,
  });
  assert.deepEqual(of("en", "x translated-rtl"), {
    translated: true,
    target: null,
  });
  assert.deepEqual(of("en", "untranslated-ltrx"), {
    translated: false,
    target: null,
  });
});

test("language tags map to the site's locales", () => {
  assert.equal(siteLocaleOf("ja", LOCALES), "ja");
  assert.equal(siteLocaleOf("ES_mx", LOCALES), "es");
  assert.equal(siteLocaleOf("zh-CN", LOCALES), "zh-Hans");
  assert.equal(siteLocaleOf("zh", LOCALES), "zh-Hans");
  assert.equal(siteLocaleOf("zh-Hans-TW", LOCALES), "zh-Hans");
  assert.equal(siteLocaleOf("zh-Hant", LOCALES), null);
  assert.equal(siteLocaleOf("zh-HK", LOCALES), null);
  assert.equal(siteLocaleOf("", LOCALES), null);
  assert.equal(siteLocaleOf("de", LOCALES), null);
});

test("the locale cookie is written as next-intl's links write it", () => {
  assert.equal(localeCookie("ja"), "NEXT_LOCALE=ja;sameSite=lax;path=/;");
});
