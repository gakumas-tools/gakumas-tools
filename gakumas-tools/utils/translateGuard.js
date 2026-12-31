// Browser page translators (Chrome's translate, others like it) move the
// page's text nodes into their own <font> wrappers. React still holds the old
// nodes, so its next update calls insertBefore or removeChild on a parent
// that no longer has them, the DOM throws NotFoundError, and the page crashes.
// This guard makes those two calls do nothing when the node they name isn't
// a child of the parent they're called on, so the page keeps working and the
// translator's text stays as it was. The well-known workaround from React's
// issue 11538.

const GUARDED = Symbol.for("gakumas.translateGuard");

/** Patches `proto` (Node.prototype in the browser) once. Returns whether it
 * patched it now. */
export function installTranslateGuard(proto) {
  if (!proto || proto[GUARDED]) return false;
  const removeChild = proto.removeChild;
  const insertBefore = proto.insertBefore;
  proto.removeChild = function (child) {
    if (child && child.parentNode !== this) return child;
    return removeChild.apply(this, arguments);
  };
  proto.insertBefore = function (node, ref) {
    if (ref && ref.parentNode !== this) return node;
    return insertBefore.apply(this, arguments);
  };
  proto[GUARDED] = true;
  return true;
}
