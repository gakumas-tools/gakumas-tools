import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { installPolyfills } from "../../../../gakumas-tools/utils/polyfills.js";

const METHODS = [
  ["Array.prototype", "findLast"],
  ["Array.prototype", "findLastIndex"],
  ["Array.prototype", "at"],
  ["Array.prototype", "toReversed"],
  ["Array.prototype", "toSorted"],
  ["Array.prototype", "with"],
  ["String.prototype", "at"],
  ["Object", "hasOwn"],
];

// A fresh realm with the methods removed, like a browser that predates them.
function oldBrowser() {
  const scope = vm.createContext({});
  for (const [owner, name] of METHODS) {
    vm.runInContext(`delete ${owner}.${name}`, scope);
  }
  return scope;
}

const run = (scope, code) => vm.runInContext(code, scope);

test("polyfills fill each missing method", () => {
  const scope = oldBrowser();
  assert.equal(run(scope, "typeof [].findLast"), "undefined");
  installPolyfills(run(scope, "globalThis"));
  for (const [owner, name] of METHODS) {
    assert.equal(run(scope, `typeof ${owner}.${name}`), "function", name);
  }
});

test("polyfills behave like the built-ins", () => {
  const scope = oldBrowser();
  installPolyfills(run(scope, "globalThis"));
  const cases = [
    "[1, 2, 3, 4].findLast((n) => n % 2 == 1)",
    "[1, 2, 3, 4].findLast((n) => n > 9)",
    "[1, 2, 3, 4].findLastIndex((n) => n % 2 == 1)",
    "[1, 2, 3, 4].findLastIndex((n) => n > 9)",
    "[1, 2, 3].at(-1)",
    "[1, 2, 3].at(0)",
    "[1, 2, 3].at(5)",
    "'abc'.at(-1)",
    "JSON.stringify([1, 2, 3].toReversed())",
    "JSON.stringify([3, 1, 2].toSorted((a, b) => a - b))",
    "JSON.stringify(['a', 'b'].with(1, 'c'))",
    "JSON.stringify(['a', 'b'].with(-2, 'c'))",
    "Object.hasOwn({ a: 1 }, 'a')",
    "Object.hasOwn({ a: 1 }, 'toString')",
  ];
  for (const code of cases) {
    assert.equal(run(scope, code), eval(code), code);
  }
  assert.throws(() => run(scope, "[1].with(3, 0)"), RangeError);
  const list = run(scope, "globalThis.l = [3, 1, 2]; l.toReversed(); l.toSorted(); JSON.stringify(l)");
  assert.equal(list, "[3,1,2]");
});

test("polyfills leave existing built-ins alone", () => {
  const scope = vm.createContext({});
  const before = run(scope, "Array.prototype.findLast");
  installPolyfills(run(scope, "globalThis"));
  assert.equal(run(scope, "Array.prototype.findLast"), before);
  assert.equal(run(scope, "Object.keys(Array.prototype).length"), 0);
});
