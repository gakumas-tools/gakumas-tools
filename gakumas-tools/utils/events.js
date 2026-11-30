import { deserializeEffectSequence } from "gakumas-data";

// Our own events: a stage the site makes, played by hand on one fixed seed,
// so every entrant gets the same draws, for a week. Entries are scored by
// replaying their answers here (eventReplay.js), and each account's best
// is on the event's board (eventEntries.js).
//
// An event is either one loadout everyone plays (loadout: {...}), or one
// each player brings (loadout: null); this list holds the fixed ones' only.
// Times are UTC.

// How many entries each account may send an event a day (UTC).
export const MAX_ENTRIES_PER_DAY = 100;

function stage({ name, season, plan, criteria, turnCounts, firstTurns, effects }) {
  return {
    id: "event",
    name,
    type: "contest",
    preview: false,
    season,
    plan,
    criteria,
    turnCounts,
    firstTurns,
    effects: deserializeEffectSequence(effects),
    linkTurnCounts: [],
  };
}

export const EVENTS = [
  {
    id: "1",
    opensAt: "2026-12-01T03:00:00Z",
    closesAt: "2026-12-08T03:00:00Z",
    seed: 20261201,
    // S56 stage 3's scoring, with its own turns and one rule the game
    // doesn't have: every card used in 全力 adds 30 score.
    stage: stage({
      name: "EVENT 1",
      season: 56,
      plan: "anomaly",
      criteria: { vocal: 0.45, dance: 0.2, visual: 0.35 },
      turnCounts: { vocal: 6, dance: 2, visual: 4 },
      firstTurns: { vocal: 1, dance: 0, visual: 0 },
      effects: "at:afterCardUsed { if:stance==fullPower { score+=30 } }",
    }),
    // One 美鈴 memory for everyone.
    loadout: {
      stageId: null,
      enterPercents: false,
      supportBonus: 0.04,
      params: [923, 485, 837, 36],
      pItemIds: [263],
      skillCardIdGroups: [[542, 430, 394, 392, 382, 70]],
      customizationGroups: [[{}, {}, {}, {}, {}, {}]],
    },
  },
];

/** The event with id `id`, or null. */
export function getEvent(id) {
  return EVENTS.find((event) => event.id === id) ?? null;
}

/** "upcoming", "open" or "closed" at `now`. */
export function eventStatus(event, now = new Date()) {
  if (now < new Date(event.opensAt)) return "upcoming";
  if (now < new Date(event.closesAt)) return "open";
  return "closed";
}

/** Events newest first, as the events page lists them. */
export function listEvents() {
  return [...EVENTS].sort((a, b) => b.opensAt.localeCompare(a.opensAt));
}
