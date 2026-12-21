import { IdolRoad, Stages } from "gakumas-data";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { FaChevronLeft } from "react-icons/fa6";
import Button from "@/components/Button";
import Image from "@/components/Image";
import SharedLoadoutsList from "@/components/SharedLoadoutsList";
import SharedRunsList from "@/components/SharedRunsList";
import StageUsage from "@/components/StageUsage";
import { Link } from "@/i18n/routing";
import { getReferenceExam } from "@/utils/examReference";
import {
  generateMetadataForExam,
  generateMetadataForStage,
} from "@/utils/metadata";
import { connect } from "@/utils/mongodb";
import {
  SHARED_LOADOUT_DAYS,
  listSharedLoadouts,
  withOpeners,
} from "@/utils/shareOpens";
import { FROM_DEX } from "@/utils/shareUse";
import { runPIdolId } from "@/utils/runStats";
import {
  STAGE_RUNS_MAX,
  listBestRunPerAccount,
  listStageRuns,
} from "@/utils/sharedRuns";
import { getReferencePIdol, pIdolPath } from "@/utils/pIdolReference";
import { pIdolLabel } from "@/utils/simulationRun";
import { getReferenceStage, stageTurns } from "@/utils/stageReference";
import {
  STAGE_GAP_DAYS,
  refreshStageComparisons,
  stageRehearsalGap,
} from "@/utils/stageRehearsals";
import { stageSeason } from "@/utils/stageListing";
import { tallyStageUsage } from "@/utils/stageUsage";
import { formatStageName } from "@/utils/stages";
import CriteriaBar from "../CriteriaBar";
import styles from "../page.module.scss";
import ExamView from "./ExamView";

const PARAMS = ["vocal", "dance", "visual"];
// How many of the stage's best shared runs its page shows.
const TOP_RUNS = 3;
// An Idol Road stage is ranked per P-idol, as in the game: its page shows the
// boards of the P-idols with the best runs, this many.
const TOP_BOARDS = 5;
// How many of the loadouts players are passing around its page shows.
const SHARED_LOADOUTS = 5;

// The stage's best listed runs, as /shared?stage=<id>&sort=top ranks them.
// The page still renders without them if the database can't be reached.
const serializable = (runs) =>
  runs.map((run) => ({
    ...run,
    createdAt: run.createdAt?.toISOString?.() ?? null,
  }));

async function topRuns(stageId) {
  try {
    const { db } = await connect();
    return serializable(
      await withOpeners(db, await listStageRuns(db, stageId, TOP_RUNS)),
    );
  } catch (e) {
    console.error(e);
    return [];
  }
}

// An Idol Road stage's boards, one per P-idol, as /shared?stage=<id>&sort=top
// &pIdol=<id> ranks each: the P-idols of the stage's best listed runs, best
// first, each with its own top runs. The P-idol is read from each run's
// loadout, as the server does when it lists one.
async function topBoards(stageId) {
  try {
    const { db } = await connect();
    const pIdolIds = [];
    for (const run of await listStageRuns(db, stageId, STAGE_RUNS_MAX)) {
      const pIdolId = runPIdolId(run);
      if (pIdolId && !pIdolIds.includes(pIdolId)) pIdolIds.push(pIdolId);
      if (pIdolIds.length >= TOP_BOARDS) break;
    }
    return await Promise.all(
      pIdolIds.map(async (pIdolId) => ({
        pIdolId,
        runs: serializable(
          await withOpeners(
            db,
            await listStageRuns(db, stageId, TOP_RUNS, pIdolId),
          ),
        ),
      })),
    ).then((boards) => boards.filter((board) => board.runs.length));
  } catch (e) {
    console.error(e);
    return [];
  }
}

// The loadouts players are passing around for the stage as simulator links,
// most opened first. Empty if the database can't be reached.
async function sharedLoadouts(stageId) {
  try {
    const { db } = await connect();
    return await listSharedLoadouts(db, stageId, SHARED_LOADOUTS);
  } catch (e) {
    console.error(e);
    return [];
  }
}

// What the stage's listed runs use, from each player's best run, or null when
// too few players have listed one.
async function stageUsage(stageId) {
  try {
    const { db } = await connect();
    return tallyStageUsage(
      await listBestRunPerAccount(db, stageId, STAGE_RUNS_MAX),
    );
  } catch (e) {
    console.error(e);
    return null;
  }
}

// The deployed commit stands for the engine version, as for listed runs.
const ENGINE_VERSION = process.env.RENDER_GIT_COMMIT || null;

// One comparison simulated per page view, in the background, one at a time.
let refreshing = null;
function refreshInBackground(db, stageId) {
  if (refreshing) return;
  refreshing = refreshStageComparisons(db, stageId, ENGINE_VERSION)
    .catch((err) => console.error("refreshStageComparisons", err))
    .finally(() => (refreshing = null));
}

// How the simulator compares with the rehearsals players shared for this
// stage, summed up (never one comparison), or null.
async function rehearsalGap(stageId) {
  try {
    const { db } = await connect();
    const gap = await stageRehearsalGap(db, stageId);
    refreshInBackground(db, stageId);
    return gap;
  } catch (e) {
    console.error(e);
    return null;
  }
}

const percent = (v) => `${Math.round((Number(v) || 0) * 1000) / 10}%`;

export async function generateMetadata({ params }) {
  const { locale, id } = await params;
  const exam = getReferenceExam(id);
  if (exam) return await generateMetadataForExam(exam, locale);
  const stage = getReferenceStage(id);
  if (!stage) notFound();
  return await generateMetadataForStage(stage, locale);
}

export default async function StagePage({ params }) {
  const { locale, id } = await params;
  setRequestLocale(locale);

  const exam = getReferenceExam(id);
  if (exam) return <ExamView exam={exam} locale={locale} />;

  const stage = getReferenceStage(id);
  if (!stage) notFound();

  const t = await getTranslations({ locale, namespace: "StagePage" });
  const tStage = await getTranslations({ locale, namespace: "StageSummary" });
  const tType = await getTranslations({ locale, namespace: "StageSelectModal" });
  const tDex = await getTranslations({ locale, namespace: "Dex" });
  const tPage = await getTranslations({ locale, namespace: "EntityPage" });
  const { counts, total } = stageTurns(stage);
  const idolRoad = stage.type == "idolRoad";
  const [runs, gap, usage, sharing] = await Promise.all([
    idolRoad ? topBoards(Number(stage.id)) : topRuns(Number(stage.id)),
    rehearsalGap(Number(stage.id)),
    stageUsage(Number(stage.id)),
    sharedLoadouts(stage.id),
  ]);
  // The 応援/トラブル lines stay in the game's own wording in every locale.
  const stageTexts = idolRoad ? IdolRoad.getStageTexts(Number(stage.id)) : [];
  // A contest stage's P-item, as the game shows it, when it was read.
  const contestTexts =
    stage.type == "contest" ? Stages.getTexts(Number(stage.id)) : [];

  return (
    <article className={styles.page}>
      <Link className={styles.back} href="/dex/reference/stages">
        <FaChevronLeft aria-hidden="true" />
        {tPage("back", { category: tDex("tabs.stages") })}
      </Link>

      <header className={styles.heading}>
        <h1>{formatStageName(stage, tStage)}</h1>
        <div className={styles.tags}>
          <span className={styles.tag}>{tType(stage.type)}</span>
          {!idolRoad && stage.plan && (
            <span className={styles.tag}>
              <Image
                src={`/plans/${stage.plan}.png`}
                alt=""
                width={14}
                height={14}
              />
              {tDex(`plans.${stage.plan}`)}
            </span>
          )}
          {stage.preview && <span className={styles.tag}>{t("preview")}</span>}
        </div>
      </header>

      {idolRoad && <p className={styles.note}>{t("idolRoadNote")}</p>}

      <table className={styles.table}>
        <thead>
          <tr>
            <th />
            {PARAMS.map((p) => (
              <th key={p} className={styles[p]}>
                {t(p)}
              </th>
            ))}
            <th>{t("total")}</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">{t("criteria")}</th>
            {PARAMS.map((p) => (
              <td key={p}>{percent(stage.criteria?.[p])}</td>
            ))}
            <td />
          </tr>
          <tr>
            <th scope="row">{t("turns")}</th>
            {counts.map((n, i) => (
              <td key={i}>{n}</td>
            ))}
            <td>{total}</td>
          </tr>
          <tr>
            <th scope="row">{t("firstTurn")}</th>
            {PARAMS.map((p) => (
              <td key={p}>{percent(stage.firstTurns?.[p])}</td>
            ))}
            <td />
          </tr>
        </tbody>
      </table>
      <CriteriaBar criteria={stage.criteria} />

      {gap && (
        <p className={styles.note}>
          {t("rehearsalGap", {
            count: gap.count,
            sources: gap.sources,
            days: STAGE_GAP_DAYS,
            gap: `${(Math.round(gap.medianAbsGap * 1000) / 10).toFixed(1)}%`,
          })}
        </p>
      )}

      {stageTexts.length > 0 && (
        <section className={styles.section}>
          <h2>{t("stageTexts")}</h2>
          {stageTexts.map(({ recommendedEffect, lines }) => (
            <div key={recommendedEffect} className={styles.branch}>
              <h3>
                {t("recommendedEffect", {
                  effect: recommendedEffect,
                })}
              </h3>
              <ul className={`${styles.list} ${styles.effectLines}`}>
                {lines.map((line, i) => (
                  <li key={i} className={styles.effectLine}>
                    <span className={styles.turns}>
                      {line.turn != null && t("turnN", { n: line.turn })}
                    </span>
                    {line.kind && (
                      <span className={`${styles.tag} ${styles[line.kind]}`}>
                        {t(line.kind)}
                      </span>
                    )}
                    {line.kind == "pItem" ? (
                      <span lang="ja" className={styles.effectText}>
                        <strong>{line.text.split("\n")[0]}</strong>
                        <span className={styles.pItemText}>
                          {line.text.split("\n").slice(1).join("\n")}
                        </span>
                      </span>
                    ) : (
                      <span lang="ja" className={styles.effectText}>
                        {line.text}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      )}

      {contestTexts.length > 0 && (
        <section className={styles.section}>
          <h2>{t("stagePItem")}</h2>
          <ul className={`${styles.list} ${styles.effectLines}`}>
            {contestTexts.map((line, i) => (
              <li key={i} className={styles.effectLine}>
                <span lang="ja" className={styles.effectText}>
                  <strong>{line.text.split("\n")[0]}</strong>
                  <span className={styles.pItemText}>
                    {line.text.split("\n").slice(1).join("\n")}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className={styles.links}>
        <Button
          style="primary"
          href={`/simulator?stage=${stage.id}&from=${FROM_DEX}`}
          locale={locale}
          reload
        >
          {t("openSimulator")}
        </Button>
        <Button href={`/shared?stage=${stage.id}&sort=top`}>
          {t("sharedRuns")}
        </Button>
        {stageSeason(stage.id) && (
          <Button href={`/shared?season=${stageSeason(stage.id)}`}>
            {t("seasonBoard", { season: stageSeason(stage.id) })}
          </Button>
        )}
      </div>

      <section className={styles.section}>
        <h2>{idolRoad ? t("topRunsPerPIdol") : t("topRuns")}</h2>
        {!runs.length ? (
          <p className={styles.note}>{t("noRuns")}</p>
        ) : idolRoad ? (
          runs.map(({ pIdolId, runs: boardRuns }) => (
            <div key={pIdolId} className={styles.branch}>
              <h3>
                {getReferencePIdol(pIdolId) ? (
                  <Link href={pIdolPath(pIdolId)}>{pIdolLabel(pIdolId)}</Link>
                ) : (
                  pIdolLabel(pIdolId)
                )}
              </h3>
              <SharedRunsList
                runs={boardRuns}
                stageId={Number(stage.id)}
                ranked
              />
              <Link
                className={styles.seeBoard}
                href={{
                  pathname: "/shared",
                  query: {
                    stage: String(stage.id),
                    sort: "top",
                    pIdol: String(pIdolId),
                  },
                }}
              >
                {t("seeBoard")}
              </Link>
            </div>
          ))
        ) : (
          <SharedRunsList runs={runs} stageId={Number(stage.id)} ranked />
        )}
      </section>

      {sharing.length > 0 && (
        <section className={styles.section}>
          <h2>{t("sharingLoadouts")}</h2>
          <p className={styles.note}>
            {t("sharingLoadoutsNote", { days: SHARED_LOADOUT_DAYS })}
          </p>
          <SharedLoadoutsList loadouts={sharing} />
        </section>
      )}

      {usage && (
        <section className={styles.section}>
          <h2>{t("mostUsed")}</h2>
          <StageUsage usage={usage} />
        </section>
      )}
    </article>
  );
}
