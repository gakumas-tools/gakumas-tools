import { test } from "node:test";
import assert from "node:assert/strict";
import { Customizations, Idols, PItems, SkillCards } from "gakumas-data";
import {
  HIF_TOP100_KINDS,
  parseHifTop100Csv,
  resolveHifTop100,
} from "../../../../gakumas-tools/utils/hifTop100";
import {
  HIF_TOP100_BY_IDOL,
  HIF_TOP100_META,
} from "../../../../gakumas-tools/data/hifTop100";

const csv = (...lines) => ["kind,name,count", ...lines].join("\n");

test("parseHifTop100Csv reads kind, name and count", () => {
  assert.deepEqual(
    parseHifTop100Csv(csv("pItem,はつぼし手帳,12", "memory,天賦の才+,71")),
    [
      { kind: "pItem", name: "はつぼし手帳", count: 12, plan: null },
      { kind: "memory", name: "天賦の才+", count: 71, plan: null },
    ],
  );
  assert.deepEqual(parseHifTop100Csv("kind,name,count\n"), []);
});

test("parseHifTop100Csv refuses a bad kind, count or header", () => {
  assert.throws(() => parseHifTop100Csv(csv("drink,x,1")), /unknown kind/);
  assert.throws(
    () => parseHifTop100Csv(csv("pItem,はつぼし手帳,101")),
    /0-100/,
  );
  assert.throws(
    () => parseHifTop100Csv(csv("pItem,はつぼし手帳,1.5")),
    /0-100/,
  );
  assert.throws(() => parseHifTop100Csv(csv("pItem,,3")), /no name/);
  assert.throws(() => parseHifTop100Csv("name,count\nx,1"), /header/);
});

test("resolveHifTop100 groups by kind, most used first", () => {
  const groups = resolveHifTop100(
    parseHifTop100Csv(
      csv(
        "memory,新進気鋭+,47",
        "pItem,はつぼし手帳,12",
        "memory,天賦の才+,71",
        "pItem,オーバーパワーボール,74",
      ),
    ),
  );
  assert.deepEqual(Object.keys(groups), HIF_TOP100_KINDS);
  assert.deepEqual(
    groups.pItem.map((row) => [row.name, row.count]),
    [
      ["オーバーパワーボール", 74],
      ["はつぼし手帳", 12],
    ],
  );
  assert.deepEqual(
    groups.memory.map((row) => row.name),
    ["天賦の才+", "新進気鋭+"],
  );
  assert.deepEqual(groups.customization, []);
});

test("resolveHifTop100 finds P-items and skill cards by name, ++ cards too", () => {
  const groups = resolveHifTop100(
    parseHifTop100Csv(
      csv(
        "pItem,はつぼし手帳,1",
        "memory,天賦の才+,2",
        "memory,情熱ターン++,3",
      ),
    ),
  );
  assert.equal(PItems.getById(groups.pItem[0].pItemId).name, "はつぼし手帳");
  const [plusPlus, plus] = groups.memory;
  assert.equal(SkillCards.getById(plus.skillCardId).name, "天賦の才+");
  // A ++ card has its + card's id, told apart by level 2.
  assert.equal(plusPlus.level, 2);
  assert.equal(plus.level, undefined);
  assert.equal(
    SkillCards.getAtLevel(plusPlus.skillCardId, plusPlus.level).name,
    "情熱ターン++",
  );
  assert.equal(SkillCards.getById(plusPlus.skillCardId).name, "情熱ターン+");
});

test("resolveHifTop100 finds a customization among its card's", () => {
  const [row] = resolveHifTop100(
    parseHifTop100Csv(csv("customization,絶対に負けない+:効果追加,58")),
  ).customization;
  assert.equal(row.cardName, "絶対に負けない+");
  assert.equal(row.customizationName, "効果追加");
  assert.equal(SkillCards.getById(row.skillCardId).name, "絶対に負けない+");
  assert.ok(
    SkillCards.getById(row.skillCardId).availableCustomizations.includes(
      String(row.customizationId),
    ),
  );
  assert.equal(Customizations.getById(row.customizationId).name, "効果追加");
});

test("resolveHifTop100 keeps unknown and shared names as plain text", () => {
  const groups = resolveHifTop100(
    parseHifTop100Csv(
      csv(
        "pItem,どこにもないアイテム,5",
        "pItem,花ロボ（黄）,4",
        "memory,どこにもないカード,3",
        "customization,天賦の才+:どこにもない,2",
        "customization,どこにもないカード:集中+,1",
      ),
    ),
  );
  assert.deepEqual(
    groups.pItem.map(({ pItemId, ambiguous }) => [pItemId, ambiguous]),
    [
      [null, false],
      [null, true],
    ],
  );
  assert.equal(groups.memory[0].skillCardId, null);
  const [knownCard, unknownCard] = groups.customization;
  assert.equal(SkillCards.getById(knownCard.skillCardId).name, "天賦の才+");
  assert.equal(knownCard.customizationId, null);
  assert.equal(unknownCard.skillCardId, null);
  assert.equal(unknownCard.customizationName, "集中+");
});

test("a plan column tells shared P-item names apart; (base/+) is the base", () => {
  const head = "kind,name,count,plan";
  const groups = resolveHifTop100(
    parseHifTop100Csv(
      [
        head,
        "pItem,花ロボ（黄）,27,ロジック",
        "pItem,花ロボ（黄）,3,センス",
        "pItem,はつぼし手帳 (base/+),2,",
      ].join("\n"),
    ),
  );
  const [logic, base, sense] = [
    groups.pItem[0],
    groups.pItem[2],
    groups.pItem[1],
  ];
  assert.equal(PItems.getById(logic.pItemId).plan, "logic");
  assert.equal(PItems.getById(sense.pItemId).plan, "sense");
  assert.equal(PItems.getById(base.pItemId).name, "はつぼし手帳");
  assert.equal(base.either, true);
  assert.throws(
    () => parseHifTop100Csv([head, "pItem,花ロボ（黄）,1,ボーカル"].join("\n")),
    /unknown plan/,
  );
});

test("counts are out of the entries read for that idol", () => {
  const records = [
    { kind: "pItem", name: "H.I.Fワッペン", count: "97", plan: "" },
  ];
  assert.equal(resolveHifTop100(records, 97).pItem[0].count, 97);
  assert.throws(() => resolveHifTop100(records, 96), /count must be 0-96/);
  assert.throws(() => resolveHifTop100(records, 0), /players must be/);
});

// The only P-items the site may lack are カスタム pouches whose rows haven't
// shipped (花ロボ（黄）, メダルもじゃ（黄）...). Any other unknown name is a
// misread, as "H.I.F応援棒（赤）+" was: the game has no + form of it.
const UNSHIPPED_CUSTOM = /^.+(ロボ|もじゃ|インコ|うさぎ)（[赤青黄緑桃紫]）$/;

test("every P-item a tally names is in the data, or an unshipped カスタム pouch", () => {
  for (const [idolId, { records, players }] of Object.entries(
    HIF_TOP100_BY_IDOL,
  )) {
    for (const row of resolveHifTop100(records, players).pItem) {
      if (row.pItemId != null) continue;
      assert.match(row.name, UNSHIPPED_CUSTOM, `idol ${idolId}: ${row.name}`);
    }
  }
});

// A row the site has no entity for yet (a カスタム P-item whose row hasn't
// shipped) shows as text; but no row may be left ambiguous.
test("every hifTop100 CSV is a known idol's, with no ambiguous name", () => {
  for (const [idolId, { records, players }] of Object.entries(
    HIF_TOP100_BY_IDOL,
  )) {
    assert.ok(Idols.getById(idolId), `idol ${idolId}`);
    const groups = resolveHifTop100(records, players);
    for (const kind of HIF_TOP100_KINDS) {
      for (const row of groups[kind])
        assert.equal(row.ambiguous, false, row.name);
    }
  }
  assert.ok(HIF_TOP100_META.ranking && HIF_TOP100_META.hif);
  for (const [idolId, { readAt }] of Object.entries(HIF_TOP100_BY_IDOL)) {
    assert.match(
      String(readAt),
      /^\d{4}-\d{2}-\d{2}(–\d{2})?$/,
      `idol ${idolId} readAt`,
    );
  }
});
