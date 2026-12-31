import { PIdols, PItems, SkillCards, Stages } from "gakumas-data";
import { EntityTypes, isEntityHidden } from "@/utils/entities";
import { getReferenceStage } from "@/utils/stageReference";

// What the site added on each day: gakumas-data/json/additions.json lists,
// newest day first, the ids first added to gakumas-tools that day (JST). Base
// cards and P-items only; their upgraded forms come with them.
// `pnpm date:additions` dates new rows under today.

export const ADDITIONS_PER_PAGE = 20;

const KINDS = [
  { key: "pIdols", type: EntityTypes.P_IDOL, data: PIdols },
  { key: "skillCards", type: EntityTypes.SKILL_CARD, data: SkillCards },
  { key: "pItems", type: EntityTypes.P_ITEM, data: PItems },
];

function shown(kind, id) {
  const entity = kind.data.getById(id);
  if (!entity || entity.upgraded || isEntityHidden(kind.type, id)) return null;
  return entity;
}

// [{ date, pIdols, skillCards, pItems, stages }] with entities in place of
// ids, leaving out hidden ones and days left empty. Anything in the data the
// list doesn't name yet goes first, under date null ("just added").
export function resolveAdditions(groups) {
  const listed = Object.fromEntries(KINDS.map((k) => [k.key, new Set()]));
  listed.stages = new Set();
  const resolve = (group) => {
    const out = { date: group.date };
    for (const kind of KINDS) {
      out[kind.key] = (group[kind.key] || [])
        .map((id) => (listed[kind.key].add(id), shown(kind, id)))
        .filter(Boolean);
    }
    out.stages = (group.stages || [])
      .map((id) => (listed.stages.add(id), getReferenceStage(id)))
      .filter(Boolean);
    return out;
  };
  const dated = groups.map(resolve);

  const unlisted = { date: null };
  for (const kind of KINDS) {
    unlisted[kind.key] = kind.data
      .getAll()
      .filter((e) => !listed[kind.key].has(e.id) && shown(kind, e.id));
  }
  unlisted.stages = Stages.getAll().filter(
    (s) => !listed.stages.has(s.id) && getReferenceStage(s.id),
  );

  const isEmpty = (g) =>
    !g.stages.length && KINDS.every((k) => !g[k.key].length);
  return [unlisted, ...dated].filter((g) => !isEmpty(g));
}

// One page of days; page counts from 1.
export function additionsPage(days, page) {
  const pages = Math.max(1, Math.ceil(days.length / ADDITIONS_PER_PAGE));
  const current = Math.min(Math.max(1, Math.floor(page) || 1), pages);
  const start = (current - 1) * ADDITIONS_PER_PAGE;
  return {
    days: days.slice(start, start + ADDITIONS_PER_PAGE),
    page: current,
    pages,
  };
}

const ADDITION_KEYS = ["pIdols", "skillCards", "pItems", "stages"];

const keysOf = (group) =>
  ADDITION_KEYS.flatMap((key) => group[key].map((e) => `${key}:${e.id}`));

// What a visitor has seen, to keep in their browser: the newest listed day,
// and the entries not listed under a day yet (just added, or announced).
export function additionsMark(days) {
  const dated = days.find((d) => d.date);
  const undated = days.find((d) => !d.date);
  return {
    date: dated?.date || null,
    seen: undated ? keysOf(undated) : [],
  };
}

// How many of each kind were added since a mark: entries on days after its
// date, and undated ones, leaving out any it already saw undated (so a row
// that was "just added" then gets its day doesn't count twice). Null without
// a mark: a first visit has nothing to compare with.
export function additionsSince(days, mark) {
  if (!mark?.date) return null;
  const seen = new Set(mark.seen || []);
  const counts = Object.fromEntries(ADDITION_KEYS.map((k) => [k, 0]));
  counts.previews = 0;
  for (const day of days) {
    if (day.date && day.date <= mark.date) continue;
    for (const key of ADDITION_KEYS) {
      const fresh = day[key].filter((e) => !seen.has(`${key}:${e.id}`));
      counts[key] += fresh.length;
      counts.previews += fresh.filter((e) => e.preview).length;
    }
  }
  counts.total = ADDITION_KEYS.reduce((n, k) => n + counts[k], 0);
  return counts;
}

// The newest day's names, P-idols first, for the /dex/new description: the
// names players search for on an update day. pIdolName labels a P-idol.
export function newestNames(days, pIdolName, max = 4) {
  const day = days[0];
  if (!day) return [];
  return [
    ...day.pIdols.map(pIdolName),
    ...day.skillCards.map((e) => e.name),
    ...day.pItems.map((e) => e.name),
  ]
    .filter(Boolean)
    .filter((name, i, all) => all.indexOf(name) == i)
    .slice(0, max);
}
