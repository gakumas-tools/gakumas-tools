import { getServerSession } from "next-auth/next";
import { readJsonBody } from "@/utils/apiValidation";
import { authOptions } from "@/utils/auth";
import { clientIp } from "@/utils/clientIp";
import { connect } from "@/utils/mongodb";
import { pseudonym } from "@/utils/pseudonym";
import { setShareCredit } from "@/utils/shareCredits";

const MAX_BODY_BYTES = 20_000;
const LIMIT = 60;
const WINDOW_MS = 60 * 60 * 1000;
const MAX_TRACKED = 10_000;
const recent = (global.shareCreditCounts ??= new Map());

function limited(userId) {
  const now = Date.now();
  if (recent.size > MAX_TRACKED) recent.clear();
  const times = (recent.get(userId) || []).filter((t) => now - t < WINDOW_MS);
  if (times.length >= LIMIT) return true;
  times.push(now);
  recent.set(userId, times);
  return false;
}

/**
 * A signed-in player shared a simulator link: POST { query, credit }, query
 * being the link's search string. With credit true they're credited by name
 * if the link is theirs and gets listed (setShareCredit); false takes it back.
 */
export async function POST(request) {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;
  if (!userId) return new Response("Unauthorized", { status: 401 });
  const read = await readJsonBody(request, MAX_BODY_BYTES);
  if (read.error) return new Response(read.error, { status: read.status });
  if (limited(userId)) return new Response("Too many requests", { status: 429 });
  const { query, credit } = read.body ?? {};
  try {
    const { db } = await connect();
    const { status, credited } = await setShareCredit(db, {
      userId,
      name: session.user.name,
      query,
      ipHash: pseudonym(`ip:${clientIp(request.headers)}`),
      credit: credit === true,
    });
    if (status != 200) return new Response("Invalid link", { status });
    return Response.json({ credited });
  } catch (error) {
    console.warn("shareCredit:", error.message);
    return new Response("Unavailable", { status: 503 });
  }
}
