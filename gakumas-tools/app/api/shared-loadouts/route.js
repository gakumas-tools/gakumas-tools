import { connect } from "@/utils/mongodb";
import { listSharedLoadouts } from "@/utils/shareOpens";
import { isListableStageId } from "@/utils/stageListing";

// ?stage=<id>: the simulator links for that stage that several people opened
// lately, most openers first (listSharedLoadouts). Read-only, for anyone.
export async function GET(request) {
  const stageParam = new URL(request.url).searchParams.get("stage");
  const stageId = /^\d{1,9}$/.test(stageParam ?? "") ? Number(stageParam) : NaN;
  if (!isListableStageId(stageId)) {
    return new Response("Invalid stage", { status: 400 });
  }
  let loadouts = [];
  try {
    const { db } = await connect();
    loadouts = await listSharedLoadouts(db, stageId);
  } catch (error) {
    console.warn("sharedLoadouts:", error.message);
  }
  return Response.json(loadouts, {
    headers: { "cache-control": "public, max-age=300" },
  });
}
