// Fills in the newer built-ins the site uses for browsers that predate them
// (Chrome before 110, Safari before 16), so a page doesn't crash on load:
// a zh-Hans player's /dex hit "findLast is not a function" (12-29). Each is
// added only when missing, so current browsers keep their own.

function define(target, name, value) {
  if (typeof target[name] == "function") return;
  Object.defineProperty(target, name, {
    value,
    writable: true,
    configurable: true,
    enumerable: false,
  });
}

function relativeIndex(length, index) {
  const n = Math.trunc(index) || 0;
  return n < 0 ? length + n : n;
}

export function installPolyfills(scope = globalThis) {
  const { Array: A, String: S, Object: O } = scope;

  define(A.prototype, "findLast", function (predicate, thisArg) {
    for (let i = this.length - 1; i >= 0; i--) {
      if (predicate.call(thisArg, this[i], i, this)) return this[i];
    }
    return undefined;
  });
  define(A.prototype, "findLastIndex", function (predicate, thisArg) {
    for (let i = this.length - 1; i >= 0; i--) {
      if (predicate.call(thisArg, this[i], i, this)) return i;
    }
    return -1;
  });
  define(A.prototype, "at", function (index) {
    const i = relativeIndex(this.length, index);
    return i < 0 || i >= this.length ? undefined : this[i];
  });
  define(S.prototype, "at", function (index) {
    const s = String(this);
    const i = relativeIndex(s.length, index);
    return i < 0 || i >= s.length ? undefined : s[i];
  });
  define(A.prototype, "toReversed", function () {
    return A.prototype.slice.call(this).reverse();
  });
  define(A.prototype, "toSorted", function (compare) {
    return A.prototype.slice.call(this).sort(compare);
  });
  define(A.prototype, "with", function (index, value) {
    const i = relativeIndex(this.length, index);
    if (i < 0 || i >= this.length) throw new RangeError("Invalid index");
    const copy = A.prototype.slice.call(this);
    copy[i] = value;
    return copy;
  });
  define(O, "hasOwn", function (object, key) {
    return O.prototype.hasOwnProperty.call(O(object), key);
  });
}
