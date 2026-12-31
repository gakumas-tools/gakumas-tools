import { existsSync, readFileSync } from "node:fs";

const FOLDER = new URL("./fixtures/ingame/", import.meta.url);

export const hasIngameFixtures = existsSync(FOLDER);

export function loadIngameFixture(name) {
  return JSON.parse(readFileSync(new URL(`${name}.json`, FOLDER), "utf8"));
}

// A card a fixture names (cardId, the entries of handCardIds and the like):
// the card's id (a base or + card), or { "id": <its + card's id>, "level": 2 }
// for a ++ card, which has no id of its own (スキルカードサポート raises a +
// card one more level, only inside a stage).
export function fixtureCard(ref) {
  return ref !== null && typeof ref == "object"
    ? { id: Number(ref.id), level: ref.level == 2 || ref.level == 3 ? Number(ref.level) : undefined }
    : { id: Number(ref) };
}

// Whether a card instance (or another fixture card) is the card ref names.
export function isFixtureCard(card, ref) {
  const want = fixtureCard(ref);
  return card.id == want.id && (card.level || 0) == (want.level || 0);
}

// A card instance as a fixture names it, to compare with a fixture's list.
export function fixtureCardOf(card) {
  return card.level >= 2 ? { id: card.id, level: card.level } : card.id;
}

// The order of a fixture's sorted lists (removedCardIds, a hand after the
// play): by id, a ++ card after its + card.
export function compareFixtureCards(a, b) {
  const x = fixtureCard(a);
  const y = fixtureCard(b);
  return x.id - y.id || (x.level || 0) - (y.level || 0);
}
