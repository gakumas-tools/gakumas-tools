import { previewLoadoutFromSearchParams } from "@/utils/previewLoadout";
import { sharedQuery } from "@/utils/shareOpens";

// A simulator link's loadout as it's kept once enough people open it: what it
// carries and the stage it names. Only links that name a known stage are kept
// (one with no stage opens the simulator's default, which changes).
export function simulatorLoadout(searchParams) {
  if (!searchParams.has("stage") && !searchParams.has("loadout")) return null;
  const query = sharedQuery("simulator", searchParams);
  if (!query) return null;
  let stageId;
  try {
    ({ stageId } = previewLoadoutFromSearchParams(searchParams));
  } catch {
    return null;
  }
  if (stageId == null || stageId == "custom") return null;
  return { query, stageId };
}
