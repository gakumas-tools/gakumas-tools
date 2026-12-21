import { createHash } from "node:crypto";
import { FROM_DEX } from "@/utils/shareUse";
import { SHARED_LOADOUT_DAYS } from "@/utils/stageListing";

// What makes a link a shared one, per page: the params that carry what the
// player made. Other params (tracking, display) don't change what's shared.
const CONTENT_PARAMS = {
  simulator: [
    "stage",
    "enter_percents",
    "support_bonus",
    "params",
    "items",
    "cards",
    "customizations",
    "loadout",
  ],
  tierList: ["type", "d"],
  // /s/<id>: a saved run shared as a public copy behind a short id.
  sharedRun: ["id"],
};
// At least one of these must be there for the link to carry anything shared.
const REQUIRED_PARAMS = {
  simulator: ["cards", "loadout"],
  tierList: ["d"],
  sharedRun: ["id"],
};

export const MAX_IP_HASHES = 20;

// Link-preview fetchers: they open a link to draw its card, not to look at it.
const CRAWLER =
  /bot\b|bot\/|crawler|spider|facebookexternalhit|line-poker|embedly|slackbot|discordbot|twitterbot|telegrambot|whatsapp|skypeuripreview|bingpreview|google-?inspectiontool|headlesschrome|curl\/|wget\/|python-requests|node-fetch|go-http-client/i;

export function isCrawler(userAgent) {
  return !userAgent || CRAWLER.test(userAgent);
}

/**
 * The key a shared link is counted under, or null if the URL carries nothing
 * shared. The same content opened in another language, with other params or
 * in another order gets the same key.
 */
export function shareKey(kind, searchParams) {
  const canonical = sharedQuery(kind, searchParams);
  if (canonical == null) return null;
  return createHash("sha256").update(`${kind}?${canonical}`).digest("hex").slice(0, 24);
}

/**
 * The part of a shared link that carries what the player made, as a query
 * string in a fixed order, or null if it carries nothing shared. It is what
 * shareKey hashes, and what a simulator link is kept as (sharedLoadoutWrite).
 */
export function sharedQuery(kind, searchParams) {
  if (searchParams.get("from") == FROM_DEX) return null;
  const keys = CONTENT_PARAMS[kind];
  if (!keys || !REQUIRED_PARAMS[kind].some((key) => searchParams.get(key))) return null;
  const kept = keys
    .flatMap((key) => searchParams.getAll(key).map((value) => [key, value]))
    .filter(([, value]) => value !== "");
  return new URLSearchParams(kept).toString();
}

/**
 * The writes that count one open of `key`: the counters, with the document
 * made on first sight, and the opener's pseudonym added while fewer than
 * MAX_IP_HASHES are kept. Crawlers count as unfurls and add no opener. With
 * a loadout ({ query, stageId }, a simulator link's), the loadout is kept
 * once enough people have opened it (sharedLoadoutWrite).
 */
export function shareOpenWrites({ key, kind, ipHash, crawler, now, loadout = null }) {
  const writes = [
    {
      updateOne: {
        filter: { _id: key },
        update: {
          $setOnInsert: { kind, firstAt: now },
          $set: { lastAt: now },
          $inc: crawler ? { unfurls: 1 } : { opens: 1 },
        },
        upsert: true,
      },
    },
  ];
  if (!crawler) {
    writes.push({
      updateOne: {
        filter: { _id: key, [`ipHashes.${MAX_IP_HASHES - 1}`]: { $exists: false } },
        update: { $addToSet: { ipHashes: ipHash } },
      },
    });
    if (loadout) writes.push(sharedLoadoutWrite(key, loadout));
  }
  return writes;
}

// A simulator link's loadout is kept once this many different people (by
// pseudonym, crawlers excluded) have opened it, and listed on its stage's
// page while it was opened in the last SHARED_LOADOUT_DAYS.
export const SHARED_LOADOUT_OPENERS = 3;
export { SHARED_LOADOUT_DAYS };

/**
 * The write that keeps a simulator link's loadout, { query, stageId } (query
 * from sharedQuery: the loadout only, no names, no scores), on its shareOpens
 * document once SHARED_LOADOUT_OPENERS people have opened it. Before that,
 * and once it's kept, it matches nothing. It goes after the opener is added,
 * so the open that brings the third person keeps it.
 */
export function sharedLoadoutWrite(key, { query, stageId }) {
  return {
    updateOne: {
      filter: {
        _id: key,
        [`ipHashes.${SHARED_LOADOUT_OPENERS - 1}`]: { $exists: true },
        loadoutQuery: { $exists: false },
      },
      update: { $set: { loadoutQuery: query, stageId: String(stageId) } },
    },
  };
}

/**
 * The loadouts players are passing around for a stage: kept simulator links
 * (sharedLoadoutWrite) opened in the last SHARED_LOADOUT_DAYS, most opened
 * first, as { query, openedBy, openedByMore }. Empty if they can't be read.
 */
export async function listSharedLoadouts(db, stageId, limit, now = new Date()) {
  const since = new Date(now.getTime() - SHARED_LOADOUT_DAYS * 24 * 60 * 60 * 1000);
  try {
    const docs = await db
      .collection(SHARE_OPENS)
      .aggregate([
        {
          $match: {
            stageId: String(stageId),
            loadoutQuery: { $exists: true },
            lastAt: { $gte: since },
          },
        },
        {
          $project: {
            _id: 0,
            query: "$loadoutQuery",
            openedBy: { $size: { $ifNull: ["$ipHashes", []] } },
            lastAt: 1,
          },
        },
        { $sort: { openedBy: -1, lastAt: -1 } },
        { $limit: limit },
      ])
      .toArray();
    return docs.map(({ query, openedBy }) => ({
      query,
      openedBy: Math.min(openedBy, MAX_IP_HASHES),
      openedByMore: openedBy >= MAX_IP_HASHES,
    }));
  } catch (error) {
    console.warn("sharedLoadouts:", error.message);
    return [];
  }
}

export const SHARE_OPENS = "shareOpens";

/** The key a shared run's /s/<id> link is counted under. */
export function sharedRunKey(id) {
  return shareKey("sharedRun", new URLSearchParams({ id }));
}

/**
 * The runs, each with openedBy: how many people (by pseudonym, not crawlers)
 * have opened its /s/<id> link. Only MAX_IP_HASHES are kept, so at that many
 * openedByMore is true: it's at least that. The owner's own opens aren't
 * counted (the page skips them), so it's how many others used it. usedBy
 * (and usedByMore) is the same for the people who acted on it: ran it, edited
 * it or took it as theirs (shareUseWrites). If the counts can't be read, the
 * runs come back as they were.
 */
export async function withOpeners(db, runs) {
  if (!runs.length) return runs;
  const keys = runs.map((run) => sharedRunKey(run.id));
  let docs;
  try {
    docs = await db
      .collection(SHARE_OPENS)
      .find(
        { _id: { $in: keys } },
        { projection: { ipHashes: 1, reuserHashes: 1 } },
      )
      .toArray();
  } catch (error) {
    console.warn("shareOpens:", error.message);
    return runs;
  }
  const capped = (hashes) => Math.min(hashes?.length ?? 0, MAX_IP_HASHES);
  const byKey = new Map(docs.map((doc) => [doc._id, doc]));
  return runs.map((run, i) => {
    const doc = byKey.get(keys[i]);
    const openedBy = capped(doc?.ipHashes);
    const usedBy = capped(doc?.reuserHashes);
    return {
      ...run,
      openedBy,
      openedByMore: openedBy >= MAX_IP_HASHES,
      usedBy,
      usedByMore: usedBy >= MAX_IP_HASHES,
    };
  });
}

// Longest shared-page query a reuse report may carry (simulator links with
// three phases run to a few KB).
export const MAX_SHARE_QUERY_LENGTH = 16_000;

/**
 * The key a reuse report from the browser is counted under: { kind, query },
 * query being the shared page's search string as it was at page load. Null
 * if the report isn't one of ours or the link carries nothing shared.
 */
export function shareUseKey(body) {
  const { kind, query } = body ?? {};
  if (typeof kind != "string" || !Object.hasOwn(CONTENT_PARAMS, kind)) return null;
  if (typeof query != "string" || query.length > MAX_SHARE_QUERY_LENGTH) return null;
  return shareKey(kind, new URLSearchParams(query));
}

/**
 * The writes that count one reuse of `key`: a visitor who opened the shared
 * link acting on it (running it, editing it, taking it as theirs). Only a
 * link already counted as opened gets one: no document is made here. With
 * skipFirstOpener, a visitor whose pseudonym is the link's first opener isn't
 * counted, on the guess that the first to open a link is often its maker
 * checking it; that is approximate both ways (a maker may never open their
 * own link through the server, and IPs change). The reuser's pseudonym is
 * kept while fewer than MAX_IP_HASHES are.
 */
export function shareUseWrites({ key, ipHash, now, skipFirstOpener = true }) {
  const filter = skipFirstOpener
    ? { _id: key, "ipHashes.0": { $ne: ipHash } }
    : { _id: key };
  return [
    {
      updateOne: {
        filter,
        update: { $inc: { reuses: 1 }, $set: { lastReuseAt: now } },
      },
    },
    {
      updateOne: {
        filter: { ...filter, [`reuserHashes.${MAX_IP_HASHES - 1}`]: { $exists: false } },
        update: { $addToSet: { reuserHashes: ipHash } },
      },
    },
  ];
}
