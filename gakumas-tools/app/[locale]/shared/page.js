import { setRequestLocale } from "next-intl/server";
import SharedRunsBrowse from "@/components/SharedRunsBrowse";
import { getStage } from "gakumas-loadout";
import {
  generateMetadataForSharedSeason,
  generateMetadataForSharedStage,
  generateMetadataForTool,
} from "@/utils/metadata";
import { connect } from "@/utils/mongodb";
import { OG_SIZE } from "@/utils/og";
import { withOpeners } from "@/utils/shareOpens";
import {
  STAGE_RUNS_MAX,
  browseListedRuns,
  listStageRuns,
  listedRunStages,
  parseCursor,
  parseStageId,
  listSeasonBoard,
} from "@/utils/sharedRuns";
import {
  contestSeasons,
  parseSeason,
  seasonStageIds,
} from "@/utils/stageListing";

export async function generateMetadata({ params, searchParams }) {
  const { locale } = await params;
  const query = await searchParams;
  // A season's board gets its own card once it has a run.
  const season = parseSeason(query.season);
  if (season != null && seasonStageIds(season).length) {
    const { db } = await connect();
    const board = await listSeasonBoard(db, season);
    const count = board.reduce((sum, { runs }) => sum + runs.length, 0);
    if (count) {
      const metadata = await generateMetadataForSharedSeason(
        season,
        count,
        locale,
      );
      const imageQuery = new URLSearchParams({ season, locale, n: count });
      metadata.openGraph.images = [
        { url: `/api/shared-board-preview?${imageQuery}`, ...OG_SIZE },
      ];
      return metadata;
    }
  }
  const stageId = parseStageId(query.stage);
  // One P-idol's board of an Idol Road stage gets that board's card.
  const pIdolId = query.sort == "top" ? parseStageId(query.pIdol) : null;
  // getStage falls back to a default stage for an id it doesn't know.
  const stage = stageId != null ? getStage(stageId) : null;
  if (stage?.id == stageId) {
    const { db } = await connect();
    const listed = await listedRunStages(db);
    const count = listed.find((s) => s.stageId == stageId)?.count ?? 0;
    if (count) {
      const metadata = await generateMetadataForSharedStage(
        stage,
        count,
        locale,
      );
      // The count changes the URL, so where it was posted fetches a new card
      // once more runs are listed.
      const imageQuery = new URLSearchParams({
        stage: stageId,
        locale,
        n: count,
      });
      if (pIdolId != null) imageQuery.set("pIdol", pIdolId);
      metadata.openGraph.images = [
        { url: `/api/shared-board-preview?${imageQuery}`, ...OG_SIZE },
      ];
      return metadata;
    }
  }
  return await generateMetadataForTool("sharedRuns", locale, "/shared");
}

const iso = (date) => date?.toISOString?.() ?? null;

// The runs players listed on their stages, newest first:
// /shared?stage=<id>&after=<cursor>. With a stage, sort=top ranks its runs
// by the server-simulated mean instead, as the simulator's panel does.
export default async function SharedRunsPage({ params, searchParams }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const query = await searchParams;
  const seasons = contestSeasons();

  // A contest season's board: /shared?season=<n>.
  const season = parseSeason(query.season);
  if (season != null && seasonStageIds(season).length) {
    const { db } = await connect();
    const board = await Promise.all(
      (await listSeasonBoard(db, season)).map(async ({ stageId, runs }) => ({
        stageId,
        runs: (await withOpeners(db, runs)).map((run) => ({
          ...run,
          createdAt: iso(run.createdAt),
        })),
      })),
    );
    return (
      <SharedRunsBrowse
        stages={[]}
        stageId={null}
        sort="top"
        pIdolId={null}
        runs={[]}
        next={null}
        paged={false}
        seasons={seasons}
        season={season}
        board={board}
      />
    );
  }

  const stageId = parseStageId(query.stage);
  const top = stageId != null && query.sort == "top";
  const after = top ? null : parseCursor(query.after);
  // An Idol Road stage's top runs can be one P-idol's board (&pIdol=<id>).
  const pIdolId = top ? parseStageId(query.pIdol) : null;

  const { db } = await connect();
  const [stages, { runs: found, next }] = await Promise.all([
    listedRunStages(db),
    top
      ? listStageRuns(db, stageId, STAGE_RUNS_MAX, pIdolId).then((runs) => ({
          runs,
          next: null,
        }))
      : browseListedRuns(db, { stageId, after }),
  ]);
  const runs = await withOpeners(db, found);

  return (
    <SharedRunsBrowse
      stages={stages}
      stageId={stageId}
      sort={top ? "top" : "new"}
      pIdolId={pIdolId}
      runs={runs.map((run) => ({ ...run, createdAt: iso(run.createdAt) }))}
      next={next}
      paged={!!after}
      seasons={seasons}
    />
  );
}
