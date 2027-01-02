import { SHARE_OPENS, shareKey } from "@/utils/shareOpens";

export const SHARE_CREDITS = "shareCredits";

// Longest simulator query a credit may carry (as MAX_SHARE_QUERY_LENGTH).
export const MAX_CREDIT_QUERY_LENGTH = 16_000;
// Longest name kept with a credit.
export const MAX_CREDIT_NAME_LENGTH = 64;

/**
 * A signed-in player who shares a simulator link may be credited by name if
 * the link is listed on its stage (listSharedLoadouts). The credit is kept
 * under the link's shareOpens key, so the same loadout in another language or
 * param order is the same link.
 *
 * Only the link's maker can be credited: the first signed-in player to share
 * it while nobody but they have opened it (no opener counted yet, or theirs
 * first). A player passing on a link they were sent opened it first
 * and is refused. The first credit stands; taking it back (credit false)
 * removes only the player's own.
 *
 * Returns { status, credited }: 400 if the query carries no loadout.
 */
export async function setShareCredit(
  db,
  { userId, name, query, ipHash, credit, now = new Date() },
) {
  if (typeof query != "string" || query.length > MAX_CREDIT_QUERY_LENGTH) {
    return { status: 400, credited: false };
  }
  const key = shareKey("simulator", new URLSearchParams(query));
  if (!key) return { status: 400, credited: false };
  const credits = db.collection(SHARE_CREDITS);

  if (!credit) {
    await credits.deleteOne({ _id: key, userId });
    return { status: 200, credited: false };
  }

  const opens = await db
    .collection(SHARE_OPENS)
    .findOne({ _id: key }, { projection: { ipHashes: { $slice: 1 } } });
  // Crawler unfurls make the document without an opener: only a person who
  // opened it before the sharer stops the credit.
  const firstOpener = opens?.ipHashes?.[0];
  if (firstOpener && firstOpener !== ipHash) {
    const existing = await credits.findOne({ _id: key });
    return { status: 200, credited: existing?.userId === userId };
  }

  await credits.updateOne(
    { _id: key },
    {
      $setOnInsert: {
        userId,
        name: String(name || "").slice(0, MAX_CREDIT_NAME_LENGTH),
        at: now,
      },
    },
    { upsert: true },
  );
  const doc = await credits.findOne({ _id: key });
  return { status: 200, credited: doc?.userId === userId };
}
