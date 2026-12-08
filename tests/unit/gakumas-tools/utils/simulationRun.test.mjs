import { test } from "node:test";
import assert from "node:assert/strict";
import {
  deriveRunMeta,
  extractLoadoutFields,
  formatRelative,
  normalizeSavedRun,
  pIdolLabel,
  sameRunInputs,
  stageLabelOf,
  tickLabelStep,
} from "../../../../gakumas-tools/utils/simulationRun.js";

const NOW = Date.parse("2026-10-30T12:00:00Z");
const ago = (ms) => new Date(NOW - ms).toISOString();
const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

const EXPECTED = {
  en: ["now", "5m ago", "3h ago", "2d ago"],
  ja: ["今", "5分前", "3時間前", "一昨日"],
  "zh-Hans": ["现在", "5分钟前", "3小时前", "前天"],
  ko: ["지금", "5분 전", "3시간 전", "그저께"],
};

for (const [locale, [now, minutes, hours, days]] of Object.entries(EXPECTED)) {
  test(`formatRelative speaks ${locale}`, () => {
    assert.equal(formatRelative(ago(10 * 1000), locale, NOW), now);
    assert.equal(formatRelative(ago(5 * MIN), locale, NOW), minutes);
    assert.equal(formatRelative(ago(3 * HOUR), locale, NOW), hours);
    assert.equal(formatRelative(ago(2 * DAY), locale, NOW), days);
  });
}

test("formatRelative ignores missing or invalid timestamps", () => {
  assert.equal(formatRelative(null, "en", NOW), null);
  assert.equal(formatRelative("not a date", "en", NOW), null);
});

test("custom stages take the caller's label", () => {
  const run = { loadout: { stageId: "custom" } };
  assert.equal(stageLabelOf(run, "カスタム"), "カスタム");
});

test("Other exam runs take the caller's label", () => {
  const run = { loadout: { stageId: "exam-other" } };
  assert.equal(stageLabelOf(run, "カスタム", "その他の試験"), "その他の試験");
});

test("an unnamed custom stage stores no English name", () => {
  assert.equal(deriveRunMeta({ stageId: "custom" }).stageName, null);
  assert.equal(
    deriveRunMeta({ stageId: "custom", customStage: { name: "Mine" } })
      .stageName,
    "Mine",
  );
});

test("link runs that differ only in a later phase are different runs", () => {
  const first = {
    loadout: { stageId: 121, params: [100, 200, 300, 50] },
    linkLoadouts: [{ stageId: 121, params: [100, 200, 300, 40] }],
  };
  const second = structuredClone(first);
  assert.equal(sameRunInputs(first, second), true);
  second.linkLoadouts[0].params[3] = 60;
  assert.equal(sameRunInputs(first, second), false);
});

test("history keeps percentage input and tells it apart from raw stats", () => {
  const raw = { stageId: 1, params: [100, 200, 300, 50], enterPercents: false };
  const percents = extractLoadoutFields({ ...raw, enterPercents: true });
  assert.equal(percents.enterPercents, true);
  assert.equal(
    normalizeSavedRun({ ...percents, _id: "saved" }).loadout.enterPercents,
    true,
  );
  assert.equal(sameRunInputs({ loadout: raw }, { loadout: percents }), false);
});

test("run metadata doesn't make the same inputs a different run", () => {
  const loadout = { stageId: 1, params: [100, 200, 300, 50] };
  assert.equal(
    sameRunInputs(
      { id: "one", loadout, createdAt: "yesterday" },
      { id: "two", loadout, linkLoadouts: null, stats: { mean: 100 } },
    ),
    true,
  );
});

test("pIdolLabel reads 【<title>】<idol>, and nothing for an unknown P-idol", () => {
  assert.equal(pIdolLabel(1), "【学園生活】花海 咲季");
  assert.equal(pIdolLabel(null), null);
  assert.equal(pIdolLabel(999999), null);
});

test("tickLabelStep thins axis labels to what fits", () => {
  const four = ["2000", "4000", "6000", "8000"];
  // 4 chars * 8 + 8 = 40 px each: 4 fit in 160 px; 3 in the 134 px a
  // phone's plot has, so every other one.
  assert.equal(tickLabelStep(four, 160), 1);
  assert.equal(tickLabelStep(four, 134), 2);
  assert.equal(tickLabelStep(four, 40), 4);
  assert.equal(tickLabelStep(four, 10), 4);
  // Short labels (2K) all fit where long ones don't.
  assert.equal(tickLabelStep(["2K", "4K", "6K", "8K"], 134), 1);
  // No width yet, or nothing to label: label all.
  assert.equal(tickLabelStep(four, 0), 1);
  assert.equal(tickLabelStep([], 300), 1);
});
