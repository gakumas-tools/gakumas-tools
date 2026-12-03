import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

// bundled.js serves images from each folder's imports.js, in builds without
// NEXT_PUBLIC_GK_IMG_BASE_URL (local ones and forks). A PNG added without
// rerunning `pnpm --filter gakumas-images generate` shows there as an empty
// icon. The folders are the ones scripts/generate_image_imports.py writes.
const IMAGES = new URL("../../../packages/gakumas-images/images/", import.meta.url);
const FOLDERS = [
  "idols",
  "pDrinks/icons",
  "pDrinks/details",
  "pIdols",
  "pItems/icons",
  "pItems/details",
  "skillCards/icons",
  "skillCards/details",
];

for (const folder of FOLDERS) {
  test(`${folder}: imports.js and keys.json list every PNG`, () => {
    const dir = new URL(`${folder}/`, IMAGES);
    const pngs = readdirSync(dir)
      .filter((f) => f.endsWith(".png"))
      .map((f) => f.slice(0, -4))
      .sort();
    const imports = [
      ...readFileSync(new URL("imports.js", dir), "utf8").matchAll(
        /^import image_\S+ from "\.\/(\S+)\.png";$/gm,
      ),
    ]
      .map((m) => m[1])
      .sort();
    const keys = JSON.parse(readFileSync(new URL("keys.json", dir), "utf8")).sort();
    const rerun = "rerun `pnpm --filter gakumas-images generate`";
    assert.deepEqual(imports, pngs, `${folder}/imports.js: ${rerun}`);
    assert.deepEqual(keys, pngs, `${folder}/keys.json: ${rerun}`);
  });
}
