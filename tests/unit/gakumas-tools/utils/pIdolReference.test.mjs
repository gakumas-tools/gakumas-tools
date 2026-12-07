import { test } from "node:test";
import assert from "node:assert/strict";
import { HIDDEN_P_IDOL_IDS, PIdols } from "gakumas-data";
import { loadoutFromSearchParams } from "gakumas-loadout";
import {
  getReferencePIdol,
  otherPIdols,
  pIdolEntities,
  pIdolPath,
  pIdolPaths,
  pIdolRoadStages,
  pIdolSimulatorQuery,
} from "../../../../gakumas-tools/utils/pIdolReference.js";

const shown = PIdols.getAll().filter((p) => !HIDDEN_P_IDOL_IDS.has(p.id));

test("getReferencePIdol finds shown P-idols by a plain id only", () => {
  const pIdol = shown[0];
  assert.equal(getReferencePIdol(String(pIdol.id))?.id, pIdol.id);
  assert.equal(getReferencePIdol(`0${pIdol.id}`), null);
  assert.equal(getReferencePIdol("999999"), null);
  assert.equal(getReferencePIdol("1.5"), null);
  for (const id of HIDDEN_P_IDOL_IDS) assert.equal(getReferencePIdol(String(id)), null);
});

test("pIdolPaths lists every shown P-idol once and no hidden one", () => {
  const paths = pIdolPaths();
  assert.equal(paths.length, shown.length);
  assert.equal(new Set(paths).size, paths.length);
  assert.ok(paths.includes(pIdolPath(shown[0].id)));
  for (const id of HIDDEN_P_IDOL_IDS) assert.ok(!paths.includes(pIdolPath(id)));
});

// A P-idol in preview shows only the upgraded card and P-item the game
// announced; its base rows stay hidden until the release.
const baseFirst = (entities) =>
  entities.every((e) => e.upgraded) || !entities[0].upgraded;

test("every shown P-idol has its own skill card and P-item, base first when shown", () => {
  for (const pIdol of shown) {
    const { skillCards, pItems } = pIdolEntities(pIdol.id);
    assert.ok(skillCards.length > 0, `card for ${pIdol.id}`);
    assert.ok(pItems.length > 0, `item for ${pIdol.id}`);
    for (const e of [...skillCards, ...pItems]) assert.equal(e.pIdolId, pIdol.id);
    assert.ok(baseFirst(skillCards), `base card first for ${pIdol.id}`);
    assert.ok(baseFirst(pItems), `base item first for ${pIdol.id}`);
  }
});

test("otherPIdols are the same idol's, never the P-idol itself", () => {
  const pIdol = shown[0];
  const others = otherPIdols(pIdol);
  assert.ok(others.length > 0);
  for (const p of others) {
    assert.equal(p.idolId, pIdol.idolId);
    assert.notEqual(p.id, pIdol.id);
  }
});

test("pIdolRoadStages are Idol Road stages with pages", () => {
  for (const pIdol of shown) {
    for (const stage of pIdolRoadStages(pIdol.id)) assert.equal(stage.type, "idolRoad");
  }
});

test("the simulator link loads the P-idol's first own card and P-item (base when shown), marked from=dex", () => {
  for (const pIdol of PIdols.getAll().filter((p) => getReferencePIdol(p.id))) {
    const query = pIdolSimulatorQuery(pIdol.id);
    const { skillCards, pItems } = pIdolEntities(pIdol.id);
    const searchParams = new URLSearchParams(query);
    assert.equal(searchParams.get("from"), "dex");
    const loadout = loadoutFromSearchParams(searchParams);
    assert.equal(loadout.skillCardIdGroups[0][0], skillCards[0].id);
    assert.equal(loadout.pItemIds[0], pItems[0].id);
    assert.ok(baseFirst(skillCards) && baseFirst(pItems));
  }
});
