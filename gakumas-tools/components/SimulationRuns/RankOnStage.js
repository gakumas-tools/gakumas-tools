"use client";
import { memo, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { IdolConfig, IdolStageConfig, StageConfig } from "gakumas-engine";
import Button from "@/components/Button";
import ProgressBar from "@/components/ProgressBar";
import LoadoutContext from "@/contexts/LoadoutContext";
import SimulationRunsContext from "@/contexts/SimulationRunsContext";
import { scoreLoadoutsOnWorkers } from "@/simulator/workerPool";
import { countUse } from "@/utils/countUse";
import {
  RANK_RUNS,
  RANK_SEED,
  rankCandidates,
  rankedRuns,
} from "@/utils/rankOnStage";
import {
  computeRange,
  computeTicks,
  stageLabelOf,
} from "@/utils/simulationRun";
import AxisRow from "./AxisRow";
import CompareRow from "./CompareRow";
import styles from "./SimulationRuns.module.scss";

const STRATEGY = "HeuristicStrategy";

// The player's own saved and recent loadouts, each played on the open stage
// as it is, best first. Rows go straight into the Compare tab's grid.
function RankOnStage({ onAfterLoad }) {
  const t = useTranslations("RankOnStage");
  const tStage = useTranslations("StageSummary");
  const { loadout, stage } = useContext(LoadoutContext);
  const { history, savedRuns, loadRun } = useContext(SimulationRunsContext);
  const [progress, setProgress] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(false);
  const abortRef = useRef(null);

  useEffect(() => {
    countUse("rankOnStageOpened");
    return () => abortRef.current?.abort();
  }, []);

  const candidates = useMemo(
    () =>
      rankCandidates({ current: loadout, saved: savedRuns, history, stage }),
    [loadout, savedRuns, history, stage],
  );
  const others = candidates.length - 1;

  // A result is for the stage and open loadout it was played with: loading
  // a row or editing the loadout clears it.
  useEffect(() => {
    abortRef.current?.abort();
    setResult(null);
  }, [stage, loadout]);

  async function run() {
    countUse("rankOnStageRun");
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setError(false);
    setResult(null);
    setProgress({ done: 0, total: 1 });
    const stageConfig = new StageConfig(stage);
    try {
      const scores = await scoreLoadoutsOnWorkers(
        {
          idolStageConfigs: candidates.map(
            ({ loadout: l }) =>
              new IdolStageConfig(new IdolConfig(l), stageConfig, l.enterPercents),
          ),
          linkConfigs: null,
          strategyName: STRATEGY,
          seed: RANK_SEED,
          runs: RANK_RUNS,
        },
        ({ done, total }) => setProgress({ done, total }),
        controller.signal,
      );
      if (!controller.signal.aborted) setResult(rankedRuns(candidates, scores));
    } catch (e) {
      if (!controller.signal.aborted) {
        console.error(e);
        setError(true);
      }
    } finally {
      if (abortRef.current == controller) {
        abortRef.current = null;
        setProgress(null);
      }
    }
  }

  function handleLoad(row) {
    countUse("rankOnStageLoaded");
    loadRun({ loadout: row.loadout });
    if (onAfterLoad) onAfterLoad();
  }

  // Each row says where the loadout was played before: its name, or the
  // stage it was run on.
  const rows = useMemo(
    () =>
      result?.map((row) => {
        if (row.source == "current" || row.name) return row;
        const stage = stageLabelOf(
          row.from,
          tStage("custom"),
          tStage("otherExam"),
          tStage("lesson"),
        );
        return stage ? { ...row, name: t("from", { stage }) } : row;
      }),
    [result, t, tStage],
  );

  const range = useMemo(() => computeRange(result || []), [result]);
  const ticks = useMemo(() => computeTicks(range.min, range.max), [range]);

  return (
    <>
      <div className={styles.rankIntro}>
        <div>{t("about", { runs: RANK_RUNS })}</div>
        {progress ? (
          <div className={styles.rankProgress}>
            <ProgressBar value={progress.done} max={progress.total} />
            <Button size="sm" onClick={() => abortRef.current?.abort()}>
              {t("stop")}
            </Button>
          </div>
        ) : others > 0 ? (
          <Button size="sm" style="primary" onClick={run}>
            {t(result ? "again" : "play", { count: others })}
          </Button>
        ) : (
          <div>{t("none")}</div>
        )}
        {error && <div>{t("failed")}</div>}
      </div>

      {rows?.length > 0 && (
        <>
          <AxisRow ticks={ticks} xMin={range.min} xMax={range.max} />
          {rows.map((row) => (
            <CompareRow
              key={row.id}
              run={row}
              xMin={range.min}
              xMax={range.max}
              ticks={ticks}
              current={row.source == "current"}
              onLoad={row.source == "current" ? undefined : handleLoad}
            />
          ))}
        </>
      )}
    </>
  );
}

export default memo(RankOnStage);
