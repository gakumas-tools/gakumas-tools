import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

// The route reads through connect(); hand it a db that records the pipeline.
let pipelines;
let docs;
let fail;
const db = {
  collection(name) {
    assert.equal(name, "shareOpens");
    return {
      aggregate(pipeline) {
        pipelines.push(pipeline);
        return {
          async toArray() {
            if (fail) throw new Error("down");
            return docs;
          },
        };
      },
    };
  },
};
globalThis.mongo = { conn: { client: {}, db }, promise: null };

const { GET } = await import("../../../../../../gakumas-tools/app/api/shared-loadouts/route.js");

function get(query) {
  return GET(new Request(`http://localhost/api/shared-loadouts${query}`));
}

beforeEach(() => {
  pipelines = [];
  docs = [];
  fail = false;
});

test("lists a stage's shared loadouts, five at most, with opener counts", async () => {
  docs = [
    { query: "stage=220&cards=1", openedBy: 25, lastAt: new Date() },
    { query: "stage=220&cards=2", openedBy: 3, lastAt: new Date() },
  ];
  const res = await get("?stage=220");
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), [
    { query: "stage=220&cards=1", openedBy: 20, openedByMore: true },
    { query: "stage=220&cards=2", openedBy: 3, openedByMore: false },
  ]);
  assert.equal(pipelines.length, 1);
  assert.equal(pipelines[0][0].$match.stageId, "220");
  assert.deepEqual(pipelines[0].at(-1), { $limit: 5 });
  assert.match(res.headers.get("cache-control"), /max-age=300/);
});

test("refuses a missing or malformed stage without reading", async () => {
  for (const query of ["", "?stage=", "?stage=0", "?stage=abc", "?stage=1e3", "?stage=1234567890"]) {
    const res = await get(query);
    assert.equal(res.status, 400, query);
  }
  assert.equal(pipelines.length, 0);
});

test("an empty list when the read fails", async () => {
  fail = true;
  const res = await get("?stage=220");
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), []);
});
