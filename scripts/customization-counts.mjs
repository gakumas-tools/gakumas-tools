// Writes gakumas-tools/utils/customizationCounts.json: for each card with two
// カスタマイズ saved at the same number of dots, how many saved loadouts and memories
// hold each of its combinations (each level is one digit: 1 to 3). An import loads the look-alike saved most.
// Counts only; the input is { cards: { cardId: { key: count } } }, keyed as
// customizationKey in inferCustomizations.js.
//
//   node --loader ./scripts/extensionless-loader.mjs scripts/customization-counts.mjs counts.json
import { readFileSync, writeFileSync } from "node:fs";
import { SkillCards } from "gakumas-data";

const OUT = new URL(
  "../gakumas-tools/utils/customizationCounts.json",
  import.meta.url,
);

const dots = (key) =>
  [...key.matchAll(/\d+x(\d)/g)].reduce((sum, [, n]) => sum + Number(n), 0);

// Badges an import can't read (a dot alone, an icon) leave combinations with
// the same number of dots looking alike, so any two saved with that number
// can be a guess between them.
function lookAlike(keys) {
  const seen = new Set();
  return keys.some((key) => seen.size === seen.add(dots(key)).size);
}

const saved = JSON.parse(readFileSync(process.argv[2], "utf8")).cards;
const out = {};
for (const card of SkillCards.getAll()) {
  const counts = saved[card.id];
  const keys = Object.keys(counts || {})
    .filter((key) => /^(\d+x\d)+$/.test(key))
    .sort();
  if (!lookAlike(keys)) continue;
  out[card.id] = Object.fromEntries(keys.map((key) => [key, counts[key]]));
}
writeFileSync(OUT, JSON.stringify(out, null, 1) + "\n");
console.log(`${Object.keys(out).length} cards`);
