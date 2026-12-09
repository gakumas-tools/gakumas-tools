import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CONTEST_LAYOUT,
  MEMORY_LAYOUT,
  readBadge,
  readBadges,
  readLoadoutCards,
  guessedCardIds,
} from "../../../../../gakumas-tools/utils/imageProcessing/cardBadges.js";
import { detectLoadoutBoxes } from "../../../../../gakumas-tools/utils/imageProcessing/contestLoadoutGeometry.js";
import { closestIcon, loadImage } from "../../../../badges.mjs";

async function costs(file, cards) {
  const image = await loadImage(
    new URL(`../../../../fixtures/contest_loadout/${file}`, import.meta.url)
      .pathname,
  );
  const { mainBoxes, subBoxes } = detectLoadoutBoxes(image);
  const boxes = [...mainBoxes, ...subBoxes];
  return cards.map((i) => readBadges(image, boxes[i], CONTEST_LAYOUT).cost);
}

test("cost 10 reads both digits", async () => {
  assert.deepEqual(await costs("32.webp", [10]), [10]);
  assert.deepEqual(await costs("42.webp", [4]), [10]);
});

test("an antialiased cost digit still reads", async () => {
  assert.deepEqual(await costs("04.webp", [0]), [4]);
});

test("a number with an unrecognized digit is unread", () => {
  const templates = { 1: Array(140).fill(0), 2: Array(140).fill(0.1) };
  const one = { pixels: templates[1] };
  const two = { pixels: templates[2] };
  const unknown = { pixels: Array(140).fill(1) };
  assert.equal(readBadge([one, two], templates), 12);
  assert.equal(readBadge([one, unknown, two], templates), undefined);
  assert.equal(readBadge([unknown, one], templates, true), undefined);
});

test("a customization badge distinguishes an upgraded card from its base art", async () => {
  const image = await loadImage(
    new URL("../../../../fixtures/contest_loadout/45.webp", import.meta.url)
      .pathname,
  );
  const { mainBoxes, subBoxes } = detectLoadoutBoxes(image);
  const { skillCardIdGroups } = readLoadoutCards(
    image,
    [mainBoxes, subBoxes],
    [
      [796, 117, 752, 762, 162, 599],
      [489, 620, 705, 709, 752, 168],
    ],
  );
  assert.equal(skillCardIdGroups[1][1], 621);
  assert.equal(skillCardIdGroups[0][4], 162);
});

test("a two-digit genki badge with a narrow colored background reads", async () => {
  const image = await loadImage(
    new URL("../../../../fixtures/contest_loadout/10.webp", import.meta.url)
      .pathname,
  );
  const { mainBoxes } = detectLoadoutBoxes(image);
  assert.equal(readBadges(image, mainBoxes[0], CONTEST_LAYOUT).genki, 10);
});

test("blue card art without a genki number stays empty", async () => {
  const image = await loadImage(
    new URL("../../../../fixtures/contest_loadout/40.jpg", import.meta.url)
      .pathname,
  );
  const { subBoxes } = detectLoadoutBoxes(image);
  assert.equal(readBadges(image, subBoxes[0], CONTEST_LAYOUT).genki, null);
});

// Cards on the account's memory screens (1080x2424): the bottom-left card of
// the second row, and the first card of the first row.
async function memoryIcon(file, box) {
  const image = await loadImage(
    new URL(`../../../../fixtures/memory/account/${file}`, import.meta.url)
      .pathname,
  );
  return closestIcon(readBadges(image, box, MEMORY_LAYOUT).icon);
}

test("a basic card's orange corner is not read as an icon", async () => {
  const box = { x: 78.39, y: 1861.79, width: 215.76, height: 215.76 };
  assert.equal(await memoryIcon("m01.webp", box), null);
});

test("好印象 at memory scale reads as goodImpression, not fullPower", async () => {
  const box = { x: 78.39, y: 1587.74, width: 215.76, height: 215.76 };
  assert.equal(await memoryIcon("m17.webp", box), "goodImpression");
});

test("guessedCardIds lists each card read with more than one fitting customization once", () => {
  const entries = [
    { id: 1, candidates: [{}] },
    { id: 2, candidates: [{ a: 1 }, { b: 1 }] },
    { id: 3, candidates: [{ c: 1 }] },
    { id: 2, candidates: [{ a: 1 }, { b: 1 }] },
    { id: 4, candidates: [{ a: 1 }, { b: 1 }, { c: 1 }] },
  ];
  assert.deepEqual(guessedCardIds(entries), [2, 4]);
});

test("guessedCardIds is empty when every read is certain", () => {
  assert.deepEqual(guessedCardIds([{ id: 1, candidates: [{}] }]), []);
  assert.deepEqual(guessedCardIds([]), []);
});
