import { test } from "node:test";
import assert from "node:assert/strict";
import {
  FEATURE_EVENTS,
  errorPageEvents,
  featureUseWrite,
  isoWeek,
} from "../../../../gakumas-tools/utils/featureUse.js";

test("ISO weeks, at the year's edges too", () => {
  assert.equal(isoWeek(new Date("2026-11-28T05:00:00Z")), "2026-W48");
  assert.equal(isoWeek(new Date("2026-01-01T00:00:00Z")), "2026-W01");
  assert.equal(isoWeek(new Date("2027-01-01T00:00:00Z")), "2026-W53");
  assert.equal(isoWeek(new Date("2024-12-30T00:00:00Z")), "2025-W01");
});

test("an event counts once in its week's document", () => {
  const write = featureUseWrite(
    "rehearsalShared",
    new Date("2026-11-28T05:00:00Z"),
  );
  assert.deepEqual(write, {
    filter: { _id: "2026-W48:rehearsalShared" },
    update: {
      $inc: { n: 1 },
      $setOnInsert: { week: "2026-W48", event: "rehearsalShared" },
    },
  });
});

test("only the known steps are counted", () => {
  assert.equal(featureUseWrite("anything", new Date()), null);
  assert.equal(featureUseWrite(undefined, new Date()), null);
  assert.equal(FEATURE_EVENTS.length, new Set(FEATURE_EVENTS).size);
});

test("the tier list steps are counted too", () => {
  for (const event of [
    "tierListEdited",
    "tierCommunityOpened",
    "tierShareOpened",
    "tierPublishSignIn",
    "tierPublished",
  ]) {
    assert.ok(featureUseWrite(event, new Date()), event);
  }
});

test("a monthly event counts in its month's document", () => {
  assert.deepEqual(
    featureUseWrite("simulatorUser", new Date("2026-11-30T23:59:00Z")),
    {
      filter: { _id: "2026-11:simulatorUser" },
      update: {
        $inc: { n: 1 },
        $setOnInsert: { month: "2026-11", event: "simulatorUser" },
      },
    },
  );
  assert.equal(
    featureUseWrite("simulatorUser", new Date("2026-12-01T00:00:00Z")).filter
      ._id,
    "2026-12:simulatorUser",
  );
});

test("a returning browser counts in its month's document", () => {
  assert.deepEqual(
    featureUseWrite("simulatorUserReturning", new Date("2026-12-05T00:00:00Z")),
    {
      filter: { _id: "2026-12:simulatorUserReturning" },
      update: {
        $inc: { n: 1 },
        $setOnInsert: { month: "2026-12", event: "simulatorUserReturning" },
      },
    },
  );
});

test("the simulator opened from a dex page, and run after, are counted", () => {
  for (const event of ["dexSimulatorOpened", "dexSimulatorRun"]) {
    assert.ok(FEATURE_EVENTS.includes(event));
    assert.equal(
      featureUseWrite(event, new Date("2026-12-07T00:00:00Z")).filter._id,
      `2026-W50:${event}`,
    );
  }
});

test("a shared link's run starting on its own is counted apart", () => {
  assert.ok(FEATURE_EVENTS.includes("sharedAutoRun"));
  assert.equal(
    featureUseWrite("sharedAutoRun", new Date("2026-12-24T00:00:00Z")).filter
      ._id,
    "2026-W52:sharedAutoRun",
  );
});

test("the steps of listing a run on its stage's page are counted", () => {
  for (const event of ["stageListStarted", "stageListSignIn", "stageListed"]) {
    assert.ok(FEATURE_EVENTS.includes(event));
    assert.equal(
      featureUseWrite(event, new Date("2026-12-07T00:00:00Z")).filter._id,
      `2026-W50:${event}`,
    );
  }
});

test("the simulator's sharing steps are counted weekly", () => {
  for (const event of [
    "simulatorUrlCopied",
    "simulatorShareOpened",
    "shareLinkCopied",
    "shareImageSaved",
    "shareToX",
    "shareResultSignIn",
    "shareResultMade",
  ]) {
    assert.ok(FEATURE_EVENTS.includes(event));
    assert.equal(
      featureUseWrite(event, new Date("2026-12-07T00:00:00Z")).filter._id,
      `2026-W50:${event}`,
    );
  }
});

test("the player pages' use is counted weekly", () => {
  for (const event of [
    "pIdolPageOpened",
    "hifTop100Opened",
    "homeNewestClicked",
    "whatsNewShown",
    "whatsNewClicked",
    "whatsNewDismissed",
  ]) {
    assert.ok(FEATURE_EVENTS.includes(event));
    assert.equal(
      featureUseWrite(event, new Date("2026-12-07T00:00:00Z")).filter._id,
      `2026-W50:${event}`,
    );
  }
});

test("each stage type's simulator users count once a month", async () => {
  const { MONTHLY_EVENTS, simulatorStageEvent } =
    await import("../../../../gakumas-tools/utils/featureUse.js");
  assert.equal(simulatorStageEvent("idolRoad"), "simulatorStageIdolRoad");
  assert.equal(simulatorStageEvent("produceExam"), "simulatorStageProduceExam");
  assert.equal(simulatorStageEvent("linkContest"), "simulatorStageLinkContest");
  assert.equal(simulatorStageEvent("nope"), null);
  assert.equal(simulatorStageEvent(undefined), null);
  const now = new Date("2026-12-07T01:00:00Z");
  for (const type of [
    "contest",
    "linkContest",
    "idolRoad",
    "produceExam",
    "event",
    "custom",
  ]) {
    for (const event of [
      simulatorStageEvent(type),
      `${simulatorStageEvent(type)}Returning`,
    ]) {
      assert.ok(MONTHLY_EVENTS.includes(event), event);
      assert.deepEqual(featureUseWrite(event, now).filter, {
        _id: `2026-12:${event}`,
      });
    }
  }
  assert.equal(MONTHLY_EVENTS.length, new Set(MONTHLY_EVENTS).size);
});

test("the error page and failed simulations are counted weekly", () => {
  for (const event of ["errorPageShown", "simulationFailed"]) {
    assert.ok(FEATURE_EVENTS.includes(event));
    assert.equal(
      featureUseWrite(event, new Date("2026-12-07T00:00:00Z")).filter._id,
      `2026-W50:${event}`,
    );
  }
});

test("the error page counts where it was shown, and a chunk that failed to load", () => {
  const plain = new Error("Cannot read properties of undefined");
  assert.deepEqual(errorPageEvents("/ja/simulator", plain), [
    "errorPageShown",
    "errorPageSimulator",
  ]);
  assert.deepEqual(errorPageEvents("/", plain), [
    "errorPageShown",
    "errorPageHome",
  ]);
  assert.deepEqual(errorPageEvents("/en", plain), [
    "errorPageShown",
    "errorPageHome",
  ]);
  assert.deepEqual(
    errorPageEvents("/zh-Hans/dex/reference/p-items/524", plain),
    ["errorPageShown", "errorPageDex"],
  );
  assert.deepEqual(errorPageEvents("/s/abc", undefined), [
    "errorPageShown",
    "errorPageShared",
  ]);
  assert.deepEqual(errorPageEvents("/ko/constructor", plain), [
    "errorPageShown",
    "errorPageOther",
  ]);
  const chunk = Object.assign(new Error("Loading chunk 812 failed."), {
    name: "ChunkLoadError",
  });
  assert.deepEqual(errorPageEvents("/calculator/hif", chunk), [
    "errorPageShown",
    "errorPageCalculator",
    "errorPageChunk",
  ]);
  assert.ok(
    errorPageEvents(
      "/simulator",
      new TypeError("Failed to fetch dynamically imported module: /x.js"),
    ).includes("errorPageChunk"),
  );
  for (const path of [
    "/",
    "/simulator",
    "/dex",
    "/rehearsal",
    "/memories",
    "/calculator",
    "/s/x",
    "/other",
  ]) {
    for (const event of errorPageEvents(path, chunk)) {
      assert.ok(FEATURE_EVENTS.includes(event), event);
      assert.ok(featureUseWrite(event, new Date()), event);
    }
  }
});

test("each weekly simulator event is counted in its week, and nothing else is", async () => {
  const { featureUseWrite, weeklySimulatorEvent, SIMULATOR_ENTRIES } =
    await import("../../../../gakumas-tools/utils/featureUse.js");
  const now = new Date("2026-12-24T00:00:00Z");
  for (const kind of ["Visitor", "User"]) {
    for (const entry of SIMULATOR_ENTRIES) {
      const event = weeklySimulatorEvent(kind, entry);
      for (const e of [event, `${event}Returning`]) {
        assert.equal(featureUseWrite(e, now)?.filter._id, `2026-W52:${e}`);
      }
    }
  }
  assert.equal(weeklySimulatorEvent("Player", "dex"), null);
  assert.equal(weeklySimulatorEvent("User", "home"), null);
  assert.equal(featureUseWrite("simulatorWeekUserHome", now), null);
});

test("a visit counts the site, its part and its language once a month", async () => {
  const { MONTHLY_EVENTS, siteVisitEvents } = await import(
    "../../../../gakumas-tools/utils/featureUse.js"
  );
  const cases = [
    ["/", "ja", "Home", "Ja"],
    ["/en", "en", "Home", "En"],
    ["/simulator", "ja", "Simulator", "Ja"],
    ["/zh-Hans/simulator", "zh-Hans", "Simulator", "ZhHans"],
    ["/dex", "ja", "Dex", "Ja"],
    ["/dex/collection", "ja", "Dex", "Ja"],
    ["/ko/dex/tier-list/skillCard", "ko", "TierList", "Ko"],
    ["/dex/reference/p-idols/172", "ja", "DexReference", "Ja"],
    ["/es/dex/new", "es", "DexNew", "Es"],
    ["/hif-top100", "ja", "HifTop100", "Ja"],
    ["/rehearsal", "ja", "Rehearsal", "Ja"],
    ["/memories", "ja", "Memories", "Ja"],
    ["/lesson-calculator", "ja", "Calculator", "Ja"],
    ["/calculator", "ja", "Calculator", "Ja"],
    ["/s/abc123", "ja", "Shared", "Ja"],
    ["/shared", "en", "Shared", "En"],
    ["/events/1", "ja", "Other", "Ja"],
    ["/simulatorx", "ja", "Other", "Ja"],
  ];
  for (const [path, locale, section, lang] of cases) {
    const events = siteVisitEvents(path, locale);
    assert.deepEqual(
      events,
      ["siteVisitor", `siteVisitor${section}`, `siteVisitorLocale${lang}`],
      path,
    );
    for (const event of events) {
      assert.ok(MONTHLY_EVENTS.includes(event), event);
      assert.ok(MONTHLY_EVENTS.includes(`${event}Returning`), event);
      assert.ok(featureUseWrite(event, new Date()).filter._id.includes(":"));
    }
  }
  assert.deepEqual(siteVisitEvents("/simulator", "xx"), [
    "siteVisitor",
    "siteVisitorSimulator",
  ]);
  assert.equal(MONTHLY_EVENTS.length, new Set(MONTHLY_EVENTS).size);
});

test("an install counts in its week, a home-screen open in its month", async () => {
  const { MONTHLY_EVENTS } = await import(
    "../../../../gakumas-tools/utils/featureUse.js"
  );
  assert.ok(FEATURE_EVENTS.includes("appInstalled"));
  assert.ok(featureUseWrite("appInstalled", new Date()));
  assert.ok(MONTHLY_EVENTS.includes("siteVisitorInstalled"));
  assert.ok(MONTHLY_EVENTS.includes("siteVisitorInstalledReturning"));
  assert.ok(
    featureUseWrite("siteVisitorInstalled", new Date()).filter._id.includes(":"),
  );
});
