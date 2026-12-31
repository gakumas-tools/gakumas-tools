import { test } from "node:test";
import assert from "node:assert/strict";

// gk-img caches each path for 5 days, so a replaced image (gk-img#58's
// per-idol icons) kept its old art until the build's image hash went on
// every URL.
process.env.NEXT_PUBLIC_GK_IMG_BASE_URL = "https://gkimg.example";
process.env.NEXT_PUBLIC_GK_IMG_VERSION = "abc123";
const { default: getImages, isGkImgUrl } = await import(
  "../../../packages/gakumas-images/remote.js"
);

test("every gk-img URL carries the image version", () => {
  const entities = [
    { _type: "idol", id: 1 },
    { _type: "pDrink", id: 1 },
    { _type: "pIdol", id: 1 },
    { _type: "pItem", id: 1 },
    { _type: "skillCard", id: 306 },
    { _type: "supportCard", id: 1 },
  ];
  for (const entity of entities) {
    for (const url of Object.values(getImages(entity, 1))) {
      assert.match(url, /^https:\/\/gkimg\.example\/.+\?v=abc123$/, url);
      assert.ok(isGkImgUrl(url));
    }
  }
  assert.equal(
    getImages({ _type: "skillCard", id: 306 }, 1).icon,
    "https://gkimg.example/skill_cards/icons/306_1.webp?v=abc123",
  );
});
