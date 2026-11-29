"use client";
import { memo } from "react";
import { useTranslations } from "next-intl";
import { FaShareNodes } from "react-icons/fa6";
import { IdolRoad, PIdols } from "gakumas-data";
import { getStage } from "gakumas-loadout";
import Button from "@/components/Button";
import ButtonGroup from "@/components/ButtonGroup";
import Select from "@/components/Select";
import SharedRunsList from "@/components/SharedRunsList";
import { pIdolLabel } from "@/utils/simulationRun";
import { useRouter } from "@/i18n/routing";
import { formatStageName } from "@/utils/stages";
import SeasonBoard from "./SeasonBoard";
import styles from "./SharedRunsBrowse.module.scss";

function pageQuery({ stageId = null, sort = "new", pIdolId = null, after = null }) {
  const query = {};
  if (stageId != null) query.stage = String(stageId);
  if (stageId != null && sort == "top") query.sort = "top";
  if (stageId != null && sort == "top" && pIdolId) query.pIdol = String(pIdolId);
  if (after) query.after = after;
  return query;
}

// The runs players listed on their stages, newest first. Picking a stage
// shows only its runs, on one score axis so they read against each other,
// and can rank them by the score the server simulated. An Idol Road stage is
// ranked per P-idol in the game, so its top runs can be one P-idol's board.
// With a season, it's that contest season's board instead (SeasonBoard).
function SharedRunsBrowse({
  stages,
  stageId,
  sort,
  pIdolId,
  runs,
  next,
  paged,
  seasons = [],
  season = null,
  board = null,
}) {
  const t = useTranslations("SharedRunsBrowse");
  const tStage = useTranslations("StageSummary");
  const router = useRouter();

  const stageName = (id) => formatStageName(getStage(id), tStage);

  const stageOptions = [
    { value: "", label: t("allStages") },
    ...(stageId != null && !stages.some((stage) => stage.stageId === stageId)
      ? [{ value: stageId, label: stageName(stageId) }]
      : []),
    ...stages.map((stage) => ({
      value: stage.stageId,
      label: t("stageOption", {
        name: stageName(stage.stageId),
        count: stage.count,
      }),
    })),
  ];

  function pickStage(value) {
    router.push({
      pathname: "/shared",
      query: pageQuery({ stageId: value ? Number(value) : null, sort }),
    });
  }

  // The P-idols whose road has this stage (one whose road isn't known may
  // have it too), for the top runs of an Idol Road stage.
  const idolRoad = stageId != null && getStage(stageId)?.type == "idolRoad";
  const pIdolOptions =
    idolRoad && sort == "top"
      ? [
          { value: "", label: t("allPIdols") },
          ...PIdols.getAll()
            .filter((pIdol) => {
              const ids = IdolRoad.getStageIds(pIdol.id);
              return ids == null || ids.includes(stageId) || pIdol.id == pIdolId;
            })
            .map((pIdol) => ({ value: pIdol.id, label: pIdolLabel(pIdol.id) })),
        ]
      : null;

  function pickPIdol(value) {
    router.push({
      pathname: "/shared",
      query: pageQuery({ stageId, sort, pIdolId: value ? Number(value) : null }),
    });
  }

  const views = seasons.length > 0 && (
    <ButtonGroup
      className={styles.views}
      selected={season != null ? "season" : "stages"}
      options={[
        { value: "stages", label: t("view.stages"), href: "/shared" },
        {
          value: "season",
          label: t("view.season"),
          href: { pathname: "/shared", query: { season: String(seasons[0]) } },
        },
      ]}
    />
  );

  if (season != null) {
    return (
      <div className={styles.browse}>
        <SeasonBoard seasons={seasons} season={season} board={board ?? []}>
          <h2 className={styles.title}>{t("title")}</h2>
          {views}
        </SeasonBoard>
      </div>
    );
  }

  return (
    <div className={styles.browse}>
      <div className={styles.header}>
        <h2 className={styles.title}>{t("title")}</h2>
        <p className={styles.hint}>{t("hint")}</p>
        {views}
        <label className={styles.stagePicker}>
          {t("stage")}
          <Select
            value={stageId ?? ""}
            options={stageOptions}
            onChange={pickStage}
            size="sm"
          />
        </label>
        {stageId != null && (
          <ButtonGroup
            className={styles.sorts}
            selected={sort}
            options={["new", "top"].map((key) => ({
              value: key,
              label: t(`sort.${key}`),
              href: {
                pathname: "/shared",
                query: pageQuery({ stageId, sort: key, pIdolId }),
              },
            }))}
          />
        )}
        {pIdolOptions && (
          <label className={styles.stagePicker}>
            {t("pIdol")}
            <Select
              value={pIdolId ?? ""}
              options={pIdolOptions}
              onChange={pickPIdol}
              size="sm"
            />
          </label>
        )}
      </div>

      {runs.length ? (
        <SharedRunsList runs={runs} stageId={stageId} ranked={sort == "top"} />
      ) : (
        <div className={styles.empty}>
          <p>{t("empty")}</p>
          <Button href="/simulator" style="primary" size="sm">
            <FaShareNodes />
            {t("emptyAction")}
          </Button>
        </div>
      )}

      <div className={styles.pages}>
        {paged && (
          <Button
            size="sm"
            href={{ pathname: "/shared", query: pageQuery({ stageId }) }}
          >
            {t("newest")}
          </Button>
        )}
        {next && (
          <Button
            size="sm"
            className={styles.older}
            href={{
              pathname: "/shared",
              query: pageQuery({ stageId, after: next }),
            }}
          >
            {t("older")}
          </Button>
        )}
      </div>
    </div>
  );
}

export default memo(SharedRunsBrowse);
