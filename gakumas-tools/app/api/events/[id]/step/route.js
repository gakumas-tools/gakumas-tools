import { getServerSession } from "next-auth/next";
import { authOptions } from "@/utils/auth";
import { readJsonBody } from "@/utils/apiValidation";
import { clientIp } from "@/utils/clientIp";
import { EVENTS_RELEASED, getEvent } from "@/utils/events";
import { stepEvent } from "@/utils/eventSteps";
import { connect } from "@/utils/mongodb";
import { pseudonym } from "@/utils/pseudonym";

const MAX_BODY_BYTES = 64_000;

// The next step of the event's manual play: { answers } so far (and
// { loadout } if the event takes your own) in, what the next prompt shows
// out, or the score when the stage ends. The seed stays on the server.
export async function POST(request, { params }) {
  if (!EVENTS_RELEASED) return new Response("Not found", { status: 404 });
  const { id } = await params;
  const { body, error, status } = await readJsonBody(request, MAX_BODY_BYTES);
  if (error) return new Response(error, { status });
  const session = await getServerSession(authOptions);
  const { db } = await connect();
  const result = await stepEvent(db, getEvent(id), {
    userId: session?.user?.id ?? null,
    address: pseudonym(`ip:${clientIp(request.headers)}`),
    answers: body.answers,
    loadout: body.loadout ?? null,
  });
  if (result.error) {
    return Response.json(
      { error: result.error, at: result.at ?? null },
      { status: result.status },
    );
  }
  return Response.json(result, { headers: { "cache-control": "no-store" } });
}
