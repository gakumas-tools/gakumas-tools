/**
 * Dates the rows a release adds for the "What's new" page: every skill card,
 * P-item, P-idol and stage in the csv that packages/gakumas-data/json/
 * additions.json doesn't list yet goes under today (JST).
 *
 * Run via:
 *   pnpm date:additions [YYYY-MM-DD]
 *
 * Run it on a release's data branch after its rows are in, and commit the
 * file with them. Prints what it added; changes nothing when all are dated.
 * Rows still in previews.csv or hidden.js, and stages marked preview, are
 * left for their own release day.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { parseCsvRecords } from "gakumas-data/utils/csv";
import {
  ADDITION_FILES,
  dateAdditions,
  formatAdditions,
  jstDate,
} from "gakumas-data/utils/additions";
import {
  HIDDEN_CARD_IDS,
  HIDDEN_ITEM_IDS,
  HIDDEN_P_IDOL_IDS,
} from "gakumas-data/utils/hidden";

const DATA = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../packages/gakumas-data",
);
const FILE = resolve(DATA, "json/additions.json");

const date = process.argv[2] || jstDate();
if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
  console.error(`Not a date: ${date}`);
  process.exit(1);
}
const rows = Object.fromEntries(
  Object.entries(ADDITION_FILES).map(([key, file]) => [
    key,
    parseCsvRecords(readFileSync(resolve(DATA, "csv", file), "utf8")),
  ]),
);
const previews = parseCsvRecords(
  readFileSync(resolve(DATA, "csv/previews.csv"), "utf8"),
);
const previewIds = (type) =>
  previews.filter((row) => row.type === type).map((row) => row.id);
const skip = {
  skillCards: new Set([...previewIds("skillCard"), ...HIDDEN_CARD_IDS]),
  pItems: new Set([...previewIds("pItem"), ...HIDDEN_ITEM_IDS]),
  pIdols: new Set([...previewIds("pIdol"), ...HIDDEN_P_IDOL_IDS]),
};
const { days, added } = dateAdditions(
  JSON.parse(readFileSync(FILE, "utf8")),
  rows,
  date,
  skip,
);
if (!added) {
  console.log("Every row is dated already.");
} else {
  writeFileSync(FILE, formatAdditions(days));
  for (const [key, ids] of Object.entries(added)) {
    if (ids.length) console.log(`${date} ${key}: ${ids.join(", ")}`);
  }
}
