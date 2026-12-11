import { getStage } from "gakumas-loadout";
import { getTranslations, setRequestLocale } from "next-intl/server";
import Simulator from "@/components/Simulator";
import { generateMetadataForTool } from "@/utils/metadata";
import { OG_SIZE } from "@/utils/og";
import {
  previewLoadoutFromSearchParams,
  searchParamsFromRecord,
} from "@/utils/previewLoadout";
import { formatStageNameText } from "@/utils/stages";
import { recordShareOpen } from "@/utils/recordShareOpen";

// The stage a shared link names, as text, so where the link is posted its
// title says which stage the loadout is for.
async function sharedStageName(shared, locale) {
  if (!shared.has("stage") && !shared.has("loadout")) return null;
  const loadout = previewLoadoutFromSearchParams(shared);
  if (loadout.stageId == null) return null;
  const stage = getStage(loadout.stageId, loadout.customStage);
  if (!stage) return null;
  const t = await getTranslations({ locale, namespace: "StageSummary" });
  return formatStageNameText(stage, t);
}

export async function generateMetadata({ params, searchParams }) {
  const { locale } = await params;
  const metadata = await generateMetadataForTool("simulator", locale, "/simulator");
  const shared = searchParamsFromRecord(await searchParams);
  await recordShareOpen("simulator", shared);
  const stageName = await sharedStageName(shared, locale);
  if (stageName) {
    const title = `${stageName} | ${metadata.title}`;
    metadata.title = title;
    metadata.openGraph.title = title;
    if (metadata.twitter) metadata.twitter.title = title;
  }
  const query = new URLSearchParams(shared);
  query.set("locale", locale);
  metadata.openGraph.images = [
    { url: `/api/preview?${query.toString()}`, ...OG_SIZE },
  ];

  return metadata;
}

export default async function SimulatorPage({ params }) {
  const { locale } = await params;
  setRequestLocale(locale);

  return <Simulator />;
}
