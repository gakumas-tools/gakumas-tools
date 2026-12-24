import { headers } from "next/headers";
import { clientIp } from "@/utils/clientIp";
import { connect } from "@/utils/mongodb";
import { previewLoadoutFromSearchParams } from "@/utils/previewLoadout";
import { pseudonym } from "@/utils/pseudonym";
import {
  SHARE_OPENS,
  isCrawler,
  shareKey,
  shareOpenWrites,
  shareQuery,
} from "@/utils/shareOpens";

const LIMIT = 60;
const WINDOW_MS = 60 * 60 * 1000;
const MAX_TRACKED = 10_000;
const recent = (global.shareOpenCounts ??= new Map());

function limited(ipHash) {
  const now = Date.now();
  if (recent.size > MAX_TRACKED) recent.clear();
  const times = (recent.get(ipHash) || []).filter((t) => now - t < WINDOW_MS);
  if (times.length >= LIMIT) return true;
  times.push(now);
  recent.set(ipHash, times);
  return false;
}

// A simulator link's content params and the stage they're for, kept on the
// link's count once enough people have opened it (shareOpenWrites).
function sharedLoadout(searchParams) {
  // Without a stage of its own, a link would read as the default stage's.
  if (!searchParams.get("stage") && !searchParams.getAll("loadout").some(Boolean)) {
    return null;
  }
  try {
    const stageId = Number(previewLoadoutFromSearchParams(searchParams).stageId);
    return { query: shareQuery("simulator", searchParams), stageId };
  } catch {
    return null;
  }
}

/**
 * Counts an open of a shared link to `kind`'s page. Never throws and never
 * holds the page up: the write goes out without being awaited.
 */
export async function recordShareOpen(kind, searchParams) {
  try {
    const key = shareKey(kind, searchParams);
    if (!key) return;
    const requestHeaders = await headers();
    const ipHash = pseudonym(`ip:${clientIp(requestHeaders)}`);
    if (limited(ipHash)) return;
    const writes = shareOpenWrites({
      key,
      kind,
      ipHash,
      crawler: isCrawler(requestHeaders.get("user-agent")),
      now: new Date(),
      loadout: kind == "simulator" ? sharedLoadout(searchParams) : null,
    });
    connect()
      .then(({ db }) => db.collection(SHARE_OPENS).bulkWrite(writes, { ordered: true }))
      .catch((error) => console.warn("shareOpens:", error.message));
  } catch (error) {
    console.warn("shareOpens:", error.message);
  }
}
