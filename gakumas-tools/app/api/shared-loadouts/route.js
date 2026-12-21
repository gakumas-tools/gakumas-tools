import { connect } from "@/utils/mongodb";
import { listSharedLoadouts } from "@/utils/shareOpens";
import { isListableStageId } from "@/utils/stageListing";

// As many as the stage page shows.
const LIMIT = 5;

// The loadouts players are sharing for a stage, most opened first
// (listSharedLoadouts): ?stage=N -> [{ query, openedBy, openedByMore }].
// Only the loadout, so a few minutes' cache is fine.
export async function GET(request) {
  const stageParam = new URL(request.url).searchParams.get("stage");
  const stageId = /^\d{1,9}$/.test(stageParam ?? "") ? Number(stageParam) : NaN;
  if (!isListableStageId(stageId)) {
    return new Response("Invalid stage", { status: 400 });
  }
  const { db } = await connect();
  const loadouts = await listSharedLoadouts(db, stageId, LIMIT);
  return Response.json(loadouts, {
    headers: { "cache-control": "public, max-age=300" },
  });
}
