import { test } from "node:test";
import assert from "node:assert/strict";
import { HIDDEN_P_IDOL_IDS, PIdols } from "gakumas-data";
import {
  EntityTypes,
  isEntityHidden,
} from "../../../../gakumas-tools/utils/entities.js";

test("hidden P-idols are hidden, and only the April Fools idol's", () => {
  for (const id of HIDDEN_P_IDOL_IDS) {
    assert.ok(PIdols.getById(id), `${id} still has data`);
    assert.equal(PIdols.getById(id).idolId, 14, `${id}`);
    assert.equal(isEntityHidden(EntityTypes.P_IDOL, id), true, `${id}`);
  }
  assert.deepEqual([...HIDDEN_P_IDOL_IDS], [131, 132, 133]);
  assert.equal(isEntityHidden(EntityTypes.P_IDOL, 130), false);
});

test("support cards are a tier list type, sorted by type, rarity, then newest", async () => {
  const { COMPARE_FN_BY_TYPE, ENTITY_DATA_BY_TYPE } = await import(
    "../../../../gakumas-tools/utils/entities.js"
  );
  const { isTierListType } = await import(
    "../../../../gakumas-tools/utils/communityTierLists.js"
  );
  const { groupedSupportCards } = await import(
    "../../../../gakumas-tools/utils/supportCardReference.js"
  );
  const type = EntityTypes.SUPPORT_CARD;
  assert.equal(isTierListType(type), true);
  const all = ENTITY_DATA_BY_TYPE[type].getAll();
  assert.ok(all.length > 3);
  assert.equal(ENTITY_DATA_BY_TYPE[type].getById(1).id, 1);
  assert.equal(isEntityHidden(type, 1), false);
  // The same order as the reference list's groups, read top to bottom.
  const sorted = [...all].sort(COMPARE_FN_BY_TYPE[type]).map((c) => c.id);
  const reference = groupedSupportCards().flatMap((g) =>
    g.supportCards.map((c) => c.id),
  );
  assert.deepEqual(sorted, reference);
});
