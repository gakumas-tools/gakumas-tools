import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PIdols,
  PItems,
  PREVIEW_CARD_IDS,
  PREVIEW_ITEM_IDS,
  PREVIEW_P_IDOL_IDS,
  PREVIEW_SUPPORT_CARD_IDS,
  SkillCards,
  SupportCards,
} from "gakumas-data";

test("every card, P-item and P-idol says whether it is a preview", () => {
  for (const [entities, ids] of [
    [SkillCards.getAll(), PREVIEW_CARD_IDS],
    [PItems.getAll(), PREVIEW_ITEM_IDS],
    [PIdols.getAll(), PREVIEW_P_IDOL_IDS],
    [SupportCards.getAll(), PREVIEW_SUPPORT_CARD_IDS],
  ]) {
    for (const entity of entities) {
      assert.equal(entity.preview, ids.has(entity.id), `${entity._type} #${entity.id}`);
    }
  }
});

test("previews.csv names only rows that exist", () => {
  for (const id of PREVIEW_CARD_IDS) assert.ok(SkillCards.getById(id), `skillCard #${id}`);
  for (const id of PREVIEW_ITEM_IDS) assert.ok(PItems.getById(id), `pItem #${id}`);
  for (const id of PREVIEW_P_IDOL_IDS) assert.ok(PIdols.getById(id), `pIdol #${id}`);
  for (const id of PREVIEW_SUPPORT_CARD_IDS) assert.ok(SupportCards.getById(id), `supportCard #${id}`);
});
