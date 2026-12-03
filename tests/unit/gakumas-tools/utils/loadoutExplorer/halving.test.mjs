import { test } from "node:test";
import assert from "node:assert/strict";
import {
  finalRanking,
  halve,
  pairedDelta,
  survivors,
} from "../../../../../gakumas-tools/utils/loadoutExplorer/halving.js";


// A fake simulator: each config has a true mean; a seed's luck is shared by
// every config (as the same draws are), plus a little of each config's own.
function rand(seed) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
}
function fakeScorer(own = 0.1) {
  return async (configs, seed, runs) =>
    configs.map((c) =>
      Array.from({ length: runs }, (_, r) => {
        const luck = rand(seed + r)() - 0.5;
        const mine = rand((seed + r) * 7919 + c.id * 104729)() - 0.5;
        return c.mean + 2000 * luck + 2000 * own * mine;
      }),
    );
}

test("identical configs score identically on shared seeds", async () => {
  const [a, b] = await fakeScorer()([{ id: 1, mean: 100 }, { id: 1, mean: 100 }], 5, 64);
  assert.deepEqual(a, b);
  assert.deepEqual(pairedDelta(a, b), { delta: 0, se: 0, low: 0, high: 0 });
});

test("halving finds the planted best in at least 95% of seeds", async () => {
  let found = 0;
  for (let s = 0; s < 40; s++) {
    const configs = Array.from({ length: 39 }, (_, i) => ({ id: s * 100 + i, mean: 1000 + (i % 13) * 5 }));
    const planted = (s * 7) % 39;
    configs[planted] = { ...configs[planted], mean: 1080 }; // 20 above the next
    const kept = await halve(configs, fakeScorer(), { seed: s * 100000 + 1 });
    assert.ok(kept.length <= 5);
    if (kept[0].index == planted) found++;
  }
  assert.ok(found >= 38, `found ${found}/40`);
});

test("survivors keep the top third and anything within 2 SE of the best", () => {
  const best = [10, 12, 11, 13];
  const shift = (d) => best.map((x, i) => x + (Array.isArray(d) ? d[i] : d));
  const steady = Array.from({ length: 5 }, () => shift(-1)); // 1 behind on every seed: out
  const noisy = shift([18, -22, 18, -22]); // 2 behind on average, but too noisy to drop
  const scores = [best, shift(-0.5), shift(-0.6), ...steady, noisy];
  assert.deepEqual(survivors(scores, 1).sort((a, b) => a - b), [0, 1, 2, 8]);
});

test("the final ranking says better only when the interval clears 0", async () => {
  const current = { id: 1, mean: 1000 };
  const ranked = await finalRanking(current, [{ id: 2, mean: 1000 }, { id: 3, mean: 1050 }], fakeScorer(), { runs: 500 });
  assert.equal(ranked[0].config.id, 3);
  assert.equal(ranked[0].better, true);
  assert.ok(ranked[0].low > 0 && ranked[0].high > ranked[0].low);
  assert.equal(ranked[1].better, false);
  assert.equal(ranked.at(-1).current, true);
});

test("cancelling stops the search", async () => {
  const configs = Array.from({ length: 20 }, (_, i) => ({ id: i, mean: 1000 }));
  assert.equal(await halve(configs, fakeScorer(), { isCancelled: () => true }), null);
});
