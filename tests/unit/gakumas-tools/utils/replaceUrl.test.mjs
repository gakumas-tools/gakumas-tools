import { test } from "node:test";
import assert from "node:assert/strict";
import { createUrlReplacer } from "../../../../gakumas-tools/utils/replaceUrl.js";

function fakeWindow({ limit = Infinity } = {}) {
  const writes = [];
  const win = {
    location: { pathname: "/simulator" },
    history: {
      replaceState(_s, _t, url) {
        if (writes.length >= limit) throw new Error("SecurityError");
        writes.push(String(url));
      },
    },
  };
  return { win, writes };
}

test("a burst of changes writes the first at once and the last after the wait", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { win, writes } = fakeWindow();
  const replace = createUrlReplacer(win, 300);
  for (let i = 0; i < 200; i++) replace(`/simulator?n=${i}`);
  assert.deepEqual(writes, ["/simulator?n=0"]);
  t.mock.timers.tick(300);
  assert.deepEqual(writes, ["/simulator?n=0", "/simulator?n=199"]);
  t.mock.timers.tick(300);
  assert.equal(writes.length, 2);
  replace("/simulator?n=200");
  assert.equal(writes.at(-1), "/simulator?n=200");
});

test("10 seconds of changes every 10 ms stay well under Safari's 100 writes", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { win, writes } = fakeWindow();
  const replace = createUrlReplacer(win, 300);
  for (let i = 0; i < 1000; i++) {
    replace(`/simulator?n=${i}`);
    t.mock.timers.tick(10);
  }
  t.mock.timers.tick(1000);
  assert.ok(writes.length <= 40, `${writes.length} writes`);
  assert.equal(writes.at(-1), "/simulator?n=999");
});

test("a refused write doesn't throw", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { win } = fakeWindow({ limit: 0 });
  const replace = createUrlReplacer(win, 300);
  assert.doesNotThrow(() => replace("/simulator?a=1"));
  replace("/simulator?a=2");
  assert.doesNotThrow(() => t.mock.timers.tick(300));
});

test("a pending write is dropped once the page has moved", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { win, writes } = fakeWindow();
  const replace = createUrlReplacer(win, 300);
  replace("/simulator?a=1");
  replace("/simulator?a=2");
  win.location.pathname = "/dex";
  t.mock.timers.tick(300);
  assert.deepEqual(writes, ["/simulator?a=1"]);
});
