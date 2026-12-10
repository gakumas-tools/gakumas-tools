import { Customizations, SkillCards } from "gakumas-data";

export function deserializeCustomizations(str) {
  try {
    return str.split("-").map((c) =>
      c
        .split("e")
        .filter((e) => e)
        .reduce((acc, cur) => {
          const [k, v] = cur.split("x");
          acc[k] = parseInt(v, 10);
          return acc;
        }, {})
    );
  } catch (e) {
    console.error(e);
    return [];
  }
}

export function serializeCustomizations(customizations) {
  if (!customizations) return "";
  return customizations
    .map((c) =>
      Object.keys(c || {})
        .filter((k) => c[k])
        .map((k) => `${k}x${c[k]}`)
        .join("e")
    )
    .join("-");
}

export function countCustomizations(customizations) {
  if (!customizations) return 0;
  return Object.values(customizations).reduce((acc, cur) => acc + cur, 0);
}

export function fixCustomizations(customizations) {
  return Object.keys(customizations || {})
    .filter(Customizations.getById)
    .reduce((acc, cur) => {
      acc[cur] = customizations[cur];
      return acc;
    }, {});
}

// Options a card was listed with by mistake, mapped to the option the
// P図鑑 shows in their place, so what players saved before the fix keeps
// its カスタマイズ: 元気な挨拶+ 29 → 30 and ハイタッチ+ 27 → 28 (#829).
const RENAMED_CUSTOMIZATIONS = { 35: { 27: 28 }, 47: { 29: 30 } };

export function renameCardCustomizations(cardId, customizations) {
  const renamed = RENAMED_CUSTOMIZATIONS[cardId];
  if (!renamed || !customizations) return customizations;
  const out = { ...customizations };
  for (const [from, to] of Object.entries(renamed)) {
    if (!Object.hasOwn(out, from)) continue;
    if (!out[to]) out[to] = out[from];
    delete out[from];
  }
  return out;
}

export function fixCardCustomizations(cardId, rawCustomizations) {
  const card = SkillCards.getById(cardId);
  const fixed = {};
  const customizations = renameCardCustomizations(cardId, rawCustomizations);
  if (!card || !customizations) return fixed;
  for (const id of card.availableCustomizations) {
    const level = customizations[id];
    const max = Customizations.getById(id).max;
    if (Number.isInteger(level) && level > 0 && level <= max) {
      fixed[id] = level;
    }
  }
  return fixed;
}

export function fixCustomizationGroups(skillCardIdGroups, customizationGroups) {
  return skillCardIdGroups.map((ids, i) =>
    ids.map((id, j) =>
      fixCardCustomizations(id, customizationGroups?.[i]?.[j])
    )
  );
}
