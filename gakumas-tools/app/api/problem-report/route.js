import { getServerSession } from "next-auth/next";
import { readJsonBody } from "@/utils/apiValidation";
import { authOptions } from "@/utils/auth";
import { clientIp } from "@/utils/clientIp";
import { connect } from "@/utils/mongodb";
import { MAX_CONTEXT_BYTES, submitReport } from "@/utils/problemReports";
import { pseudonym } from "@/utils/pseudonym";

const MAX_BODY_BYTES = MAX_CONTEXT_BYTES + 20_000;

// Send feedback: { text, url, locale, context }. Signed in, it's kept with
// the player's name; signed out, with a hash of the address only.
export async function POST(request) {
  const session = await getServerSession(authOptions);
  const read = await readJsonBody(request, MAX_BODY_BYTES);
  if (read.error) return new Response(read.error, { status: read.status });

  const { db } = await connect();
  const result = await submitReport(db, session?.user ?? null, read.body, {
    ipHash: pseudonym(`ip:${clientIp(request.headers)}`),
    commit: process.env.RENDER_GIT_COMMIT || null,
  });
  if (result.error) {
    return Response.json(
      { error: result.error, wait: result.wait ?? null },
      { status: result.status },
    );
  }
  return Response.json({ id: result.id }, { status: 201 });
}
