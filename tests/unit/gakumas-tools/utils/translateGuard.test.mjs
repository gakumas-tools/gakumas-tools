import { test } from "node:test";
import assert from "node:assert/strict";
import { installTranslateGuard } from "../../../../gakumas-tools/utils/translateGuard.js";

// A minimal stand-in for the DOM's Node: it throws NotFoundError the way the
// browser does when the node named isn't a child.
function makeNode() {
  class FakeNode {
    constructor(name) {
      this.name = name;
      this.parentNode = null;
      this.childNodes = [];
    }
    appendChild(node) {
      node.parentNode?.removeChild(node);
      node.parentNode = this;
      this.childNodes.push(node);
      return node;
    }
    removeChild(child) {
      const i = this.childNodes.indexOf(child);
      if (i < 0) throw new Error("NotFoundError: not a child of this node");
      this.childNodes.splice(i, 1);
      child.parentNode = null;
      return child;
    }
    insertBefore(node, ref) {
      if (ref == null) return this.appendChild(node);
      if (this.childNodes.indexOf(ref) < 0)
        throw new Error("NotFoundError: not a child of this node");
      node.parentNode?.removeChild(node);
      node.parentNode = this;
      this.childNodes.splice(this.childNodes.indexOf(ref), 0, node);
      return node;
    }
  }
  return FakeNode;
}

// What a page translator does: wraps a text node in its own <font>.
function translate(parent, text) {
  const font = new parent.constructor("font");
  parent.insertBefore(font, text);
  font.appendChild(text);
  return font;
}

test("without the guard, a translated node crashes React's updates", () => {
  const FakeNode = makeNode();
  const div = new FakeNode("div");
  const text = div.appendChild(new FakeNode("#text"));
  translate(div, text);
  assert.throws(() => div.insertBefore(new FakeNode("span"), text), /NotFoundError/);
  assert.throws(() => div.removeChild(text), /NotFoundError/);
});

test("with the guard, updates on a translated node are skipped, not thrown", () => {
  const FakeNode = makeNode();
  assert.equal(installTranslateGuard(FakeNode.prototype), true);
  const div = new FakeNode("div");
  const text = div.appendChild(new FakeNode("#text"));
  const font = translate(div, text);
  const span = new FakeNode("span");
  assert.equal(div.insertBefore(span, text), span);
  assert.equal(div.removeChild(text), text);
  assert.deepEqual(div.childNodes, [font]);
  assert.equal(text.parentNode, font);
});

test("the guard leaves ordinary inserts and removes alone", () => {
  const FakeNode = makeNode();
  installTranslateGuard(FakeNode.prototype);
  const div = new FakeNode("div");
  const a = div.appendChild(new FakeNode("a"));
  const b = div.insertBefore(new FakeNode("b"), a);
  const c = div.insertBefore(new FakeNode("c"), null);
  assert.deepEqual(div.childNodes, [b, a, c]);
  assert.equal(div.removeChild(a), a);
  assert.deepEqual(div.childNodes, [b, c]);
});

test("installs once", () => {
  const FakeNode = makeNode();
  assert.equal(installTranslateGuard(FakeNode.prototype), true);
  const patched = FakeNode.prototype.insertBefore;
  assert.equal(installTranslateGuard(FakeNode.prototype), false);
  assert.equal(FakeNode.prototype.insertBefore, patched);
  assert.equal(installTranslateGuard(undefined), false);
});
