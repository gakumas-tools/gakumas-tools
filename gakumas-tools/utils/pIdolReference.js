import { IdolRoad, PIdols, PItems, SkillCards } from "gakumas-data";
import { loadoutFromSearchParams, loadoutToSearchParams } from "gakumas-loadout";
import { EntityTypes, isEntityHidden } from "@/utils/entities";
import { FROM_DEX } from "@/utils/shareUse";
import { getReferenceStage } from "@/utils/stageReference";

// The reference pages for P-idols (the idol cards): /dex/reference/p-idols/<id>
// shows one; the P-idol collection lists them all.

export function pIdolPath(id) {
  return `/dex/reference/p-idols/${id}`;
}

// Only a plain id is looked up, so each P-idol has one URL.
export function getReferencePIdol(id) {
  if (!/^[1-9]\d*$/.test(String(id))) return null;
  const pIdol = PIdols.getById(Number(id));
  if (!pIdol || isEntityHidden(EntityTypes.P_IDOL, pIdol.id)) return null;
  return pIdol;
}

export function pIdolPaths() {
  return PIdols.getAll()
    .filter((p) => !isEntityHidden(EntityTypes.P_IDOL, p.id))
    .map((p) => pIdolPath(p.id));
}

// The P-idol's own skill cards and P-items, base before upgraded.
export function pIdolEntities(pIdolId) {
  const own = (type, all) =>
    all
      .filter(
        (e) =>
          e.sourceType == "pIdol" &&
          e.pIdolId == pIdolId &&
          !isEntityHidden(type, e.id),
      )
      .sort((a, b) => Number(!!a.upgraded) - Number(!!b.upgraded) || a.id - b.id);
  return {
    skillCards: own(EntityTypes.SKILL_CARD, SkillCards.getAll()),
    pItems: own(EntityTypes.P_ITEM, PItems.getAll()),
  };
}

// The stages of the P-idol's Idol Road that have a page, in road order, or []
// when its road isn't known.
export function pIdolRoadStages(pIdolId) {
  return (IdolRoad.getStageIds(pIdolId) || [])
    .map((id) => getReferenceStage(id))
    .filter(Boolean);
}

// The idol's other P-idols, rarest first, then newest.
const RARITY_ORDER = { SSR: 0, SR: 1, R: 2 };
export function otherPIdols(pIdol) {
  return PIdols.getAll()
    .filter(
      (p) =>
        p.idolId == pIdol.idolId &&
        p.id != pIdol.id &&
        !isEntityHidden(EntityTypes.P_IDOL, p.id),
    )
    .sort(
      (a, b) =>
        (RARITY_ORDER[a.rarity] ?? 9) - (RARITY_ORDER[b.rarity] ?? 9) ||
        b.id - a.id,
    );
}

// The simulator's query with the P-idol's own skill card and P-item (base) in
// the first slots and everything else as the simulator's defaults, or null if
// it has neither. Marked from=dex, so it isn't counted as a shared link.
export function pIdolSimulatorQuery(pIdolId) {
  const { skillCards, pItems } = pIdolEntities(pIdolId);
  const card = skillCards[0]?.id;
  const item = pItems[0]?.id;
  if (!card && !item) return null;
  const query = new URLSearchParams();
  if (card) query.set("cards", `${card}-0-0-0-0-0_0-0-0-0-0-0`);
  if (item) query.set("items", `${item}-0-0-0`);
  const params = loadoutToSearchParams(loadoutFromSearchParams(query));
  params.set("from", FROM_DEX);
  return params.toString();
}
