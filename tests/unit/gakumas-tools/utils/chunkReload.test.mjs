import { test } from "node:test";
import assert from "node:assert/strict";
import {
  reloadDelayForChunk,
  shouldReloadForChunk,
  workerEventError,
} from "../../../../gakumas-tools/utils/chunkReload.js";
import { isChunkLoadError } from "../../../../gakumas-tools/utils/featureUse.js";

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

test("a chunk that failed to load reloads the page at once, then once more a few seconds later", () => {
  const storage = memoryStorage();
  const t = 1_000_000;
  assert.equal(reloadDelayForChunk(chunk, "/memories", storage, t), 0);
  assert.equal(reloadDelayForChunk(chunk, "/memories", storage, t + 1000), 5000);
  assert.equal(reloadDelayForChunk(chunk, "/memories", storage, t + 8000), null);
  assert.equal(reloadDelayForChunk(chunk, "/simulator", storage, t + 8000), 0);
  // Five minutes after the first, only the second still counts.
  assert.equal(
    reloadDelayForChunk(chunk, "/memories", storage, t + 5 * 60 * 1000 + 1),
    5000,
  );
  assert.equal(
    shouldReloadForChunk(chunk, "/memories", storage, t + 5 * 60 * 1000 + 2),
    false,
  );
});

test("a key left by the one-reload version still counts as one reload", () => {
  const storage = memoryStorage();
  const t = 1_000_000;
  storage.setItem("chunkReload:/", String(t));
  assert.equal(reloadDelayForChunk(chunk, "/", storage, t + 1000), 5000);
  assert.equal(reloadDelayForChunk(chunk, "/", storage, t + 2000), null);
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

test("a worker whose script failed to load is a chunk error; one that threw is not", () => {
  // A 404 on the worker's script: an error event with no message.
  assert.equal(isChunkLoadError(workerEventError({ message: "" })), true);
  assert.equal(isChunkLoadError(workerEventError(undefined)), true);
  // A chunk the worker imports failed.
  const imported = workerEventError({
    message:
      "NetworkError: Failed to execute 'importScripts' on 'WorkerGlobalScope': The script at 'https://gktools.ris.moe/_next/static/chunks/123.js' failed to load.",
  });
  assert.equal(isChunkLoadError(imported), true);
  assert.match(imported.message, /importScripts/);
  // The simulation threw inside the worker: reported, not reloaded.
  const thrown = workerEventError({ message: "Uncaught TypeError: x is undefined" });
  assert.equal(isChunkLoadError(thrown), false);
  assert.equal(thrown.message, "Uncaught TypeError: x is undefined");
  const own = new RangeError("deep");
  assert.equal(workerEventError({ error: own, message: "Uncaught RangeError: deep" }), own);
});
