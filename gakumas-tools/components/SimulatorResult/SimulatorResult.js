import {
  memo,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useTranslations } from "next-intl";
import {
  FaCheck,
  FaCircleArrowUp,
  FaDownload,
  FaShareNodes,
  FaWandMagicSparkles,
} from "react-icons/fa6";
import { Stages } from "gakumas-data";
import Alert from "@/components/Alert";
import Button from "@/components/Button";
import ButtonGroup from "@/components/ButtonGroup";
import useRehearsalParser from "@/components/Rehearsal/useRehearsalParser";
import RehearsalComparison, {
  useComparisonSubmission,
} from "@/components/RehearsalComparison";
import useSimulatorShare from "@/components/ShareModal/useSimulatorShare";
import CompareTab from "@/components/SimulationRuns";
import SimulatorLogs from "@/components/SimulatorLogs";
import SimulatorStats from "@/components/SimulatorStats";
import { LoadoutActionsContext } from "@/contexts/LoadoutContext";
import SimulationRunsContext from "@/contexts/SimulationRunsContext";
import c from "@/utils/classNames";
import { countUse } from "@/utils/countUse";
import { downloadBlob } from "@/utils/download";
import { logEvent } from "@/utils/logging";
import { findOptimalParams } from "@/utils/paramOptimizer";
import { cellScores } from "@/utils/rehearsalComparison";
import { takeRehearsalHandoff } from "@/utils/rehearsalHandoff";
import ScoreStats from "./ScoreStats";
import LessonResult from "./LessonResult";
import TargetChance from "./TargetChance";
import SimulatorResultGraphs from "./SimulatorResultGraphs";
import styles from "./SimulatorResult.module.scss";
import KofiAd from "../KofiAd";

const TABS = ["stats", "logs", "compare", "rehearsal"];
const CONTEST_TABS = new Set(["rehearsal"]);
const TAB_STORAGE_KEY = "simulatorResultTab";
const FEEDBACK_MS = 2200;
const SPARKLE_COUNT = 4;
const SPARKLE_PATH =
  "M12 1l2.6 8.4L23 12l-8.4 2.6L12 23l-2.6-8.4L1 12l8.4-2.6z";

function OptimizeLabel({ feedback }) {
  const t = useTranslations("SimulatorResult");
  const shown = feedback?.visible;

  let text = null;
  if (feedback) {
    text =
      feedback.kind == "gain"
        ? t("optimizeGain", { gain: feedback.gain.toLocaleString("en-US") })
        : t(feedback.kind == "optimal" ? "optimizeAlready" : "optimizeFailed");
  }

  return (
    <span className={c(styles.swap, shown && styles.swapped)}>
      <span className={styles.swapIdle} aria-hidden={shown || undefined}>
        <FaWandMagicSparkles />
        {t("optimizeParams")}
      </span>
      <span
        className={c(styles.swapResult, feedback && styles[feedback.kind])}
        aria-hidden="true"
      >
        {feedback && (
          <span key={feedback.key} className={styles.swapContent}>
            {feedback.kind != "failed" && (
              <span className={styles.swapIcon}>
                <FaCheck />
                {feedback.kind == "gain" && (
                  <span className={styles.optSparkles}>
                    {Array.from({ length: SPARKLE_COUNT }, (_, i) => (
                      <svg key={i} viewBox="0 0 24 24">
                        <path d={SPARKLE_PATH} />
                      </svg>
                    ))}
                  </span>
                )}
              </span>
            )}
            {text}
          </span>
        )}
      </span>
      <span className={styles.status} role="status">
        {shown ? text : ""}
      </span>
    </span>
  );
}

function SimulatorResult({
  pending,
  data,
  config,
  stale,
  enterPercents,
  idolId,
  plan,
}) {
  const t = useTranslations("SimulatorResult");
  const { setParams } = useContext(LoadoutActionsContext);
  const { history } = useContext(SimulationRunsContext);
  const currentRun = data.run || history[0] || null;
  // Default rendered during SSR / pre-hydration. Hydrated from localStorage
  // in the effect below so the initial markup matches between server and
  // client (avoids hydration mismatch warnings).
  const [tab, setTabState] = useState("logs");
  const [tabSwitched, setTabSwitched] = useState(false);
  const [optimizeFeedback, setOptimizeFeedback] = useState(null);
  const rehearsalParser = useRehearsalParser();
  const [rehearsalCell, setRehearsalCell] = useState(null);
  // Rows carried in from the Rehearsal tool open the Rehearsal tab once, on
  // the first contest result, unless the player picks a tab first.
  const [openRehearsal, setOpenRehearsal] = useState(false);
  const { load: loadRehearsal } = rehearsalParser;

  useEffect(() => {
    try {
      const saved = localStorage.getItem(TAB_STORAGE_KEY);
      if (saved && TABS.includes(saved)) setTabState(saved);
    } catch {
      // localStorage unavailable (e.g. privacy mode) — just stick with default.
    }
  }, []);

  useEffect(() => {
    const handoff = takeRehearsalHandoff();
    if (!handoff) return;
    loadRehearsal({ data: handoff.rows, icons: handoff.icons });
    setRehearsalCell(handoff.cell);
    setOpenRehearsal(true);
  }, [loadRehearsal]);

  useEffect(() => {
    if (!optimizeFeedback?.visible) return;
    const timer = setTimeout(
      () => setOptimizeFeedback((cur) => cur && { ...cur, visible: false }),
      FEEDBACK_MS
    );
    return () => clearTimeout(timer);
  }, [optimizeFeedback]);

  const setTab = useCallback((value) => {
    setTabState(value);
    setOpenRehearsal(false);
    setTabSwitched(true);
    try {
      localStorage.setItem(TAB_STORAGE_KEY, value);
    } catch {
      // storage full / blocked — persistence degrades, tab still works.
    }
    logEvent("simulator_tab_switch", { tab: value });
  }, []);

  const optimizeParams = useCallback(() => {
    const showFeedback = (kind, gain) =>
      setOptimizeFeedback((cur) => ({
        kind,
        gain,
        key: (cur?.key || 0) + 1,
        visible: true,
      }));

    const result = findOptimalParams({
      scoreStats: data.scoreStats,
      config: data.input.config,
      enterPercents,
    });
    if (!result) {
      showFeedback("failed");
      return;
    }

    const { vocal, dance, visual } = result.params;
    const current = config.idol.params;
    const changed =
      vocal != current.vocal ||
      dance != current.dance ||
      visual != current.visual;

    if (changed) {
      setParams((cur) => [vocal, dance, visual, cur[3]]);
      const gain = Math.max(
        Math.round(
          (result.optimalScore - result.baseScore) / data.scoreStats.numRuns
        ),
        0
      );
      showFeedback("gain", gain);
    } else {
      showFeedback("optimal");
    }
    logEvent("simulator_params_optimize", {
      gain: Math.round(result.optimalScore - result.baseScore),
    });
  }, [data, config, enterPercents, setParams]);

  const isContest =
    Stages.getById(currentRun?.loadout?.stageId)?.type == "contest";
  const tabs = isContest ? TABS : TABS.filter((v) => !CONTEST_TABS.has(v));
  const shownTab = tabs.includes(tab) ? tab : "logs";

  // Shown for this visit only: the saved tab stays the player's own choice.
  useEffect(() => {
    if (!openRehearsal || !isContest) return;
    setTabState("rehearsal");
    setOpenRehearsal(false);
  }, [openRehearsal, isContest]);
  // How far players get toward sharing a comparison: weekly counts only.
  const rehearsalShown = shownTab === "rehearsal";
  const rehearsalAdded = rehearsalParser.data.length > 0;
  useEffect(() => {
    if (rehearsalShown) countUse("rehearsalTabOpened");
  }, [rehearsalShown]);
  useEffect(() => {
    if (rehearsalAdded) countUse("rehearsalResultsAdded");
  }, [rehearsalAdded]);
  useEffect(() => {
    if (rehearsalCell) countUse("rehearsalCellPicked");
  }, [rehearsalCell]);
  const rehearsalScores = useMemo(
    () =>
      rehearsalCell ? cellScores(rehearsalParser.data, ...rehearsalCell) : [],
    [rehearsalParser.data, rehearsalCell],
  );
  const submission = useComparisonSubmission({
    run: currentRun,
    enterPercents,
    rows: rehearsalParser.data,
    cell: rehearsalCell,
  });

  const downloadScores = useCallback(() => {
    const blob = new Blob([data.scores.join("\n")], { type: "text/csv" });
    downloadBlob(blob, "simulator_scores.csv");
    logEvent("simulator_scores_download", { count: data.scores.length });
  }, [data.scores]);

  const openShare = useSimulatorShare(
    pending || stale ? null : currentRun,
  );

  return (
    <div
      id="simulator_result"
      className={c(styles.result, pending && styles.pending)}
      aria-busy={pending}
    >
      {stale && <Alert>{t("staleResults")}</Alert>}
      <div className={styles.contents} data-comparison-export-hide="true">
        <ScoreStats data={data} />
        {data.input?.lesson ? (
          <LessonResult
            scores={data.scores}
            scoreStats={data.scoreStats}
            stage={data.input.lesson}
          />
        ) : (
          <TargetChance
            scores={data.scores}
            stageId={data.input?.config?.stage?.id ?? config?.stage?.id}
          />
        )}

        <SimulatorResultGraphs data={data} plan={plan} />
      </div>

      <div className={styles.actions} data-export-hide="true">
        <Button
          fill
          size="sm"
          style="primary"
          className={styles.share}
          onClick={() => openShare("result")}
          disabled={pending || stale || !currentRun}
          title={stale ? t("optimizeNeedsSimulation") : undefined}
        >
          <FaShareNodes />
          {t("shareRun")}
        </Button>
        <Button fill size="sm" onClick={downloadScores}>
          <FaDownload />
          {t("downloadScores")}
        </Button>
        <Button
          fill
          size="sm"
          className={styles.optimize}
          onClick={optimizeParams}
          disabled={pending || stale}
          title={stale ? t("optimizeNeedsSimulation") : undefined}
        >
          <OptimizeLabel feedback={optimizeFeedback} />
        </Button>
      </div>

      <div className={styles.details}>
        <div data-export-hide="true">
          <ButtonGroup
            options={tabs.map((value) => ({ value, label: t(value) }))}
            selected={shownTab}
            onChange={setTab}
          />
        </div>

        <div
          key={shownTab}
          className={c(styles.panel, tabSwitched && styles.panelEnter)}
          data-export-hide={shownTab == "rehearsal" ? undefined : "true"}
        >
          {shownTab === "logs" && (
            <SimulatorLogs
              minRun={data.minRun}
              averageRun={data.averageRun}
              maxRun={data.maxRun}
              idolId={idolId}
            />
          )}

          {shownTab === "stats" && (
            <SimulatorStats
              cardUsage={data.cardUsage}
              scoreStats={data.scoreStats}
            />
          )}

          {shownTab === "compare" && <CompareTab currentRun={currentRun} />}

          {shownTab === "rehearsal" && (
            <RehearsalComparison
              parser={rehearsalParser}
              simScores={data.scores}
              rehearsalScores={rehearsalScores}
              cell={rehearsalCell}
              onCellChange={setRehearsalCell}
              submission={submission}
            />
          )}
        </div>

        <div className={styles.footer} data-export-hide="true">
          <KofiAd />
          <a className={styles.toTop} href="#simulator_loadout">
            Top
            <FaCircleArrowUp />
          </a>
        </div>
      </div>
    </div>
  );
}

export default memo(SimulatorResult);
