import { test } from "node:test";
import assert from "node:assert/strict";
import { shouldReloadForChunk } from "../../../../gakumas-tools/utils/chunkReload.js";

function memoryStorage() {
  const items = new Map();
  return {
    getItem: (key) => (items.has(key) ? items.get(key) : null),
    setItem: (key, value) => items.set(key, String(value)),
  };
}

const chunk = Object.assign(new Error("Loading chunk 812 failed."), {
  name: "ChunkLoadError",
});

test("a chunk that failed to load reloads the page once in a while", () => {
  const storage = memoryStorage();
  const t = 1_000_000;
  assert.equal(shouldReloadForChunk(chunk, "/memories", storage, t), true);
  assert.equal(
    shouldReloadForChunk(chunk, "/memories", storage, t + 1000),
    false,
  );
  assert.equal(
    shouldReloadForChunk(chunk, "/simulator", storage, t + 1000),
    true,
  );
  assert.equal(
    shouldReloadForChunk(chunk, "/memories", storage, t + 5 * 60 * 1000 + 1),
    true,
  );
});

test("other errors, or no storage, never reload", () => {
  const storage = memoryStorage();
  assert.equal(
    shouldReloadForChunk(new TypeError("x is undefined"), "/", storage),
    false,
  );
  assert.equal(shouldReloadForChunk(undefined, "/", storage), false);
  const broken = {
    getItem() {
      throw new Error("denied");
    },
  };
  assert.equal(shouldReloadForChunk(chunk, "/", broken), false);
});
