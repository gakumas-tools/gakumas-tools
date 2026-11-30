import { getServerSession } from "next-auth/next";
import { authOptions } from "@/utils/auth";
import { readJsonBody } from "@/utils/apiValidation";
import {
  SITE_VERSION,
  getMyEntry,
  listEventBoard,
  rescoreOnce,
  submitEntry,
} from "@/utils/eventEntries";
import { EVENTS_RELEASED, getEvent } from "@/utils/events";
import { connect } from "@/utils/mongodb";

// An event's answers are a few thousand small values at most, its loadout a
// few dozen.
const MAX_BODY_BYTES = 64_000;

// The event's board, and your entry if you're signed in.
export async function GET(request, { params }) {
  if (!EVENTS_RELEASED) return new Response("Not found", { status: 404 });
  const { id } = await params;
  const event = getEvent(id);
  if (!event) return new Response("Not found", { status: 404 });
  const session = await getServerSession(authOptions);
  const { db } = await connect();
  // Entries another version of the site scored are replayed again first.
  await rescoreOnce(db, event);
  const [board, mine] = await Promise.all([
    listEventBoard(db, event.id),
    getMyEntry(db, event.id, session?.user?.id),
  ]);
  return Response.json(
    { board, mine },
    { headers: { "cache-control": "no-store" } },
  );
}

// Enter the event: { answers }, the answers you gave in its manual play,
// and { loadout } if the event takes your own. The site replays them on the
// event's seed and keeps your best score.
export async function POST(request, { params }) {
  if (!EVENTS_RELEASED) return new Response("Not found", { status: 404 });
  const { id } = await params;
  const session = await getServerSession(authOptions);
  if (!session) return new Response("Unauthorized", { status: 401 });
  const { body, error, status } = await readJsonBody(request, MAX_BODY_BYTES);
  if (error) return new Response(error, { status });

  const { db } = await connect();
  const result = await submitEntry(db, getEvent(id), session.user.id, body.answers, {
    loadout: body.loadout ?? null,
    name: session.user.name,
    version: SITE_VERSION,
  });
  if (result.error) {
    return Response.json(
      { error: result.error, at: result.at ?? null },
      { status: result.status },
    );
  }
  return Response.json(result);
}
