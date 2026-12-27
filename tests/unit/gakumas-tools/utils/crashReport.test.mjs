import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MAX_MESSAGE_LENGTH,
  STACK_LINES,
  crashReportBody,
  errorFromWorker,
  shouldSendCrash,
  workerErrorFields,
} from "../../../../gakumas-tools/utils/crashReport.js";
import { validateReport } from "../../../../gakumas-tools/utils/problemReports.js";

function memoryStorage() {
  const items = new Map();
  return {
    getItem: (key) => (items.has(key) ? items.get(key) : null),
    setItem: (key, value) => items.set(key, String(value)),
  };
}

const error = new TypeError("Cannot read properties of undefined (reading 'id')");
error.stack = [
  "TypeError: Cannot read properties of undefined (reading 'id')",
  ...Array.from({ length: 10 }, (_, i) => `    at f${i} (https://gktools.ris.moe/_next/static/chunks/${i}.js:1:${i})`),
].join("\n");

test("a crash report has the error, its first stack lines and the page, and the site accepts it", () => {
  const body = crashReportBody(error, "/ja/simulator?stage=221", "ja");
  assert.equal(body.text, "Crash: TypeError: Cannot read properties of undefined (reading 'id')");
  assert.equal(body.url, "/ja/simulator?stage=221");
  assert.equal(body.crash, true);
  assert.equal(body.context.stack.length, STACK_LINES);
  assert.equal(body.context.stack[0], "at f0 (https://gktools.ris.moe/_next/static/chunks/0.js:1:0)");
  assert.deepEqual(validateReport(body).report, { ...body, locale: "ja" });
});

test("a server error keeps its digest; long text and pages are cut to what the site takes", () => {
  const server = Object.assign(new Error("An error occurred in the Server Components render."), { digest: "12345" });
  assert.equal(crashReportBody(server, "/en", "en").context.digest, "12345");
  const long = crashReportBody(new Error("x".repeat(1000)), `/ja/simulator?${"a".repeat(5000)}`, "ja");
  assert.equal(long.text.length, MAX_MESSAGE_LENGTH);
  assert.equal(long.url, "/ja/simulator");
  assert.equal(crashReportBody(error, "//evil.example/", "en").url, "/");
  assert.ok(validateReport(long).report);
  assert.equal(crashReportBody(new Error(""), "/", "en"), null);
});

test("the same crash is sent once a day from a browser; a different one still goes", () => {
  const storage = memoryStorage();
  const t = Date.parse("2026-12-24T12:00:00Z");
  assert.equal(shouldSendCrash("Crash: A", storage, t), true);
  assert.equal(shouldSendCrash("Crash: A", storage, t + 1000), false);
  assert.equal(shouldSendCrash("Crash: B", storage, t + 1000), true);
  assert.equal(shouldSendCrash("Crash: A", storage, t + 24 * 3_600_000 + 1), true);
  assert.equal(shouldSendCrash("Crash: A", null, t), false);
});

test("a run failure in a worker reaches the report with its name, stack and label", () => {
  // What worker.js posts, through structured clone, back into an Error on the page.
  const posted = structuredClone(workerErrorFields(error));
  const rebuilt = errorFromWorker(posted);
  assert.equal(rebuilt.name, "TypeError");
  assert.equal(rebuilt.message, error.message);
  const body = crashReportBody(rebuilt, "/ja/simulator?stage=221&cards=1-2", "ja", "Simulation failed");
  assert.equal(body.text, "Simulation failed: TypeError: Cannot read properties of undefined (reading 'id')");
  assert.equal(body.context.stack[0], "at f0 (https://gktools.ris.moe/_next/static/chunks/0.js:1:0)");
  assert.equal(validateReport(body).report.crash, true);
});

test("a worker error that isn't an Error still makes a report", () => {
  const rebuilt = errorFromWorker(structuredClone(workerErrorFields("boom")));
  assert.equal(rebuilt.message, "boom");
  assert.equal(crashReportBody(rebuilt, "/en/simulator", "en", "Simulation failed").text, "Simulation failed: Error: boom");
  assert.equal(errorFromWorker({}).message, "Worker failed");
});
