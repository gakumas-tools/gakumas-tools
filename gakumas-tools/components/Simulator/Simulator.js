"use client";
import {
  startTransition,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { FaHashtag, FaPercent } from "react-icons/fa6";
import {
  IdolConfig,
  StageConfig,
  IdolStageConfig,
  planPDrinkTurns,
  STRATEGIES,
  StageEngine,
  StagePlayer,
  resetRand,
} from "gakumas-engine";
import { PDrinks, PIdols, PItems, SkillCards } from "gakumas-data";
import Alert from "@/components/Alert";
import Button from "@/components/Button";
import ButtonGroup from "@/components/ButtonGroup";
import Checkbox from "@/components/Checkbox";
import IdolRoadDataNotice from "@/components/IdolRoadDataNotice";
import IdolRoadStageLines from "@/components/IdolRoadStageLines";
import Input from "@/components/Input";
import KofiAd from "@/components/KofiAd";
import LoadoutEditor from "@/components/LoadoutEditor";
import LoadoutSummary from "@/components/LoadoutHistory/LoadoutSummary";
import SimulatorResult from "@/components/SimulatorResult";
import StageSelect from "@/components/StageSelect";
import { StageSharedLoadouts } from "@/components/SharedLoadouts";
import StageSharedRuns from "@/components/StageSharedRuns";
import StrategyPicker from "@/components/StrategyPicker";
import StagePDrinks from "@/components/StagePDrinks";
import StageStartStamina from "@/components/StageStartStamina";
import StageCheers from "@/components/StageCheers";
import StageLesson from "@/components/StageLesson";
import TurnOrder from "@/components/TurnOrder";
import WhatsNewNote from "@/components/WhatsNewNote";
import LoadoutContext from "@/contexts/LoadoutContext";
import SimulationRunsContext from "@/contexts/SimulationRunsContext";
import WorkspaceContext from "@/contexts/WorkspaceContext";
import { simulate } from "@/simulator";
import { DEFAULT_NUM_RUNS, SYNC } from "@/simulator/constants";
import {
  planPDrinksOnWorkers,
  retainWorkerPool,
  runOnWorkers,
  suggestPlaysOnWorker,
  workerCount,
} from "@/simulator/workerPool";
import c from "@/utils/classNames";
import {
  countMonthly,
  countUse,
  countWeekly,
  simulatorEntry,
} from "@/utils/countUse";
import { simulatorStageEvent } from "@/utils/featureUse";
import { lessonResult } from "@/utils/lessonResult";
import { createProgressStore } from "@/utils/progressStore";
import { FROM_DEX, reportShareUse } from "@/utils/shareUse";
import useSimulatorShare from "@/components/ShareModal/useSimulatorShare";
import {
  isSignInReturn,
  SHARE_RETURN_PARAM,
  takePendingShare,
} from "@/utils/pendingListing";
import { newManualSeed, replayingCallback } from "@/utils/manualReplay";
import { extractLoadoutFields, pIdolLabel } from "@/utils/simulationRun";
import { bucketScores, getMedianScore, mergeResults } from "@/utils/simulator";
import usePersistedState from "@/utils/usePersistedState";
import ManualPlay from "./ManualPlay";
import SimulateButton from "./SimulateButton";
import SimulatorButtons from "./SimulatorButtons";
import SimulatorSubTools from "./SimulatorSubTools";
import styles from "./Simulator.module.scss";
import { reloadForChunk } from "@/utils/chunkReload";
import { sendCrashReport } from "@/utils/crashReport";

const LINK_PHASES = ["OP", "MID", "ED"];
const NUM_RUNS_KEY = "gakumas-tools.simulator.numRuns";
const SUGGESTIONS_KEY = "gakumas-tools.simulator.showSuggestions";

// The engine's planned drink turns (one per drink it holds, the loadout's
// known drinks in slot order) under the loadout's slots.
function plannedBySlot(pDrinkIds, pDrinkTurns) {
  if (!pDrinkTurns) return null;
  let held = 0;
  return pDrinkIds.map((id) =>
    id && PDrinks.getById(id) ? (pDrinkTurns[held++] ?? null) : null,
  );
}

export default function Simulator() {
  const t = useTranslations("Simulator");

  const {
    stage,
    loadout,
    simulatorUrl,
    setSupportBonus,
    setEnterPercents,
    loadouts,
    setLoadout,
    currentLoadoutIndex,
    setCurrentLoadoutIndex,
  } = useContext(LoadoutContext);
  const { pushRun } = useContext(SimulationRunsContext);
  const { plan, idolId } = useContext(WorkspaceContext);
  const [strategy, setStrategy] = useState("HeuristicStrategy");
  const [simulatorData, setSimulatorData] = useState(null);
  const [running, setRunning] = useState(false);
  const [simError, setSimError] = useState(null);
  const [numRuns, setNumRuns] = usePersistedState(
    NUM_RUNS_KEY,
    DEFAULT_NUM_RUNS,
  );
  const { enterPercents } = loadout;

  const [pendingDecision, setPendingDecision] = useState(null);
  const [showSuggestions, setShowSuggestions] = usePersistedState(
    SUGGESTIONS_KEY,
    false,
  );
  // The simulator's expectation of each play at the card choice it was
  // worked out for (suggestPlays), shown only while that choice is pending.
  const [suggestions, setSuggestions] = useState(null);
  const resolveDecisionRef = useRef(null);
  // The manual play in hand: its input, its seed and the answers given so
  // far, so Undo can play it again to the prompt before.
  const manualPlayRef = useRef(null);
  const [canUndo, setCanUndo] = useState(false);
  const [progress] = useState(createProgressStore);
  const abortRef = useRef(null);
  const runSimulationRef = useRef(null);

  // A shared link this page was loaded with (cards or loadout in the URL at
  // mount): running it or changing it counts as someone using it. Coming back
  // from signing in to list or share a run (list=1, share=1) is the player's
  // own page, not one.
  const searchParams = useSearchParams();
  const sharedQuery = useMemo(
    () =>
      searchParams?.get("from") != FROM_DEX &&
      !isSignInReturn(searchParams) &&
      (searchParams?.get("cards") ||
        searchParams?.getAll("loadout").some(Boolean))
        ? searchParams.toString()
        : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  // Opened from a P-idol's or stage's page (from=dex, read at mount, before
  // the URL is rewritten): counts the open, and the first run after it.
  const fromDex = useMemo(
    () => searchParams?.get("from") == FROM_DEX,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  useEffect(() => {
    if (fromDex) countUse("dexSimulatorOpened");
  }, [fromDex]);
  // How this browser first came to the simulator (kept once), and its
  // weekly visit under it: which ways in bring players back the next week.
  const entryRef = useRef(null);
  useEffect(() => {
    entryRef.current = simulatorEntry(
      sharedQuery ? "shared" : fromDex ? "dex" : "plain",
    );
    countWeekly("Visitor", entryRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Back from signing in to share a result (share=1): Share opens again with
  // the run kept before sign-in, so the player can make its link.
  const [returnedShareRun, setReturnedShareRun] = useState(null);
  const openReturnedShare = useSimulatorShare(returnedShareRun);
  useEffect(() => {
    if (searchParams?.get(SHARE_RETURN_PARAM) != "1") return;
    const run = takePendingShare(window.sessionStorage, stage.id);
    if (run) setReturnedShareRun(run);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (returnedShareRun) openReturnedShare("return");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [returnedShareRun]);
  const initialSimulatorUrl = useRef(simulatorUrl);
  const reportUse = useCallback(
    () => reportShareUse("simulator", sharedQuery),
    [sharedQuery],
  );
  useEffect(() => {
    if (simulatorUrl !== initialSimulatorUrl.current) reportUse();
  }, [simulatorUrl, reportUse]);

  const config = useMemo(() => {
    // A lesson's score isn't multiplied by Vo/Da/Vi: only 体力 carries in.
    const idolConfig = new IdolConfig(
      stage.lesson
        ? { ...loadout, params: [100, 100, 100, loadout.params[3]] }
        : loadout,
    );
    const stageConfig = new StageConfig(stage);
    return new IdolStageConfig(idolConfig, stageConfig, enterPercents);
  }, [loadout, stage, enterPercents]);

  const manualInputCallback = useCallback((decision, signal) => {
    return new Promise((resolve, reject) => {
      setPendingDecision(decision);
      resolveDecisionRef.current = resolve;
      signal.addEventListener("abort", () => reject(signal.reason), {
        once: true,
      });
    });
  }, []);

  const manualInput = simulatorData?.input;
  useEffect(() => {
    if (
      !showSuggestions ||
      pendingDecision?.type !== "CARD_SELECTION" ||
      !manualInput
    ) {
      return;
    }
    countUse("manualSuggestionsShown");
    const controller = new AbortController();
    suggestPlaysOnWorker(
      {
        idolStageConfig: manualInput.config,
        linkConfigs: manualInput.linkConfigs,
        state: pendingDecision.state,
      },
      controller.signal,
    ).then(
      (result) => setSuggestions({ decision: pendingDecision, ...result }),
      (err) => {
        if (!controller.signal.aborted) console.error(err);
      },
    );
    return () => controller.abort();
  }, [showSuggestions, pendingDecision, manualInput]);

  const handleDecision = useCallback((value) => {
    if (resolveDecisionRef.current) {
      resolveDecisionRef.current(value);
      resolveDecisionRef.current = null;
      setPendingDecision(null);
    }
  }, []);

  const linkConfigs = useMemo(() => {
    if (stage.type !== "linkContest") return null;
    return loadouts.map((ld) => {
      const idolConfig = new IdolConfig(ld);
      const stageConfig = new StageConfig(stage);
      return new IdolStageConfig(idolConfig, stageConfig, enterPercents);
    });
  }, [loadouts, stage, enterPercents]);

  useEffect(() => {
    // Seed a hardware-scaled default only when the user has no saved value.
    let savedNumRuns = null;
    try {
      savedNumRuns = localStorage.getItem(NUM_RUNS_KEY);
    } catch {}
    if (savedNumRuns == null) {
      setNumRuns(Math.round(workerCount() / 2) * 1000);
    }
    return retainWorkerPool();
  }, []);

  useEffect(() => () => abortRef.current?.abort(), []);

  // A shared link opens with its score: the run starts on its own once the
  // page has settled (the step after mount, so the run count is the one the
  // page shows). It isn't the visitor using the link, so it counts only as
  // sharedAutoRun; running, editing or taking it after still counts as use.
  const [autoRunPending, setAutoRunPending] = useState(false);
  useEffect(() => {
    if (sharedQuery && strategy === "HeuristicStrategy") {
      setAutoRunPending(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!autoRunPending) return;
    setAutoRunPending(false);
    countUse("sharedAutoRun");
    runSimulationRef.current({ auto: true });
  }, [autoRunPending]);

  const setResult = useCallback(
    (result, input) => {
      const { bucketedScores, bucketSize } = bucketScores(result.scores);
      const medianScore = getMedianScore(result.scores);

      console.timeEnd("simulation");

      const run = pushRun({
        loadout: input.loadout,
        loadouts: input.loadouts,
        scores: result.scores,
        lesson: input.lesson
          ? lessonResult(result.scores, result.scoreStats, input.lesson)
          : null,
      });
      setSimulatorData({
        bucketedScores,
        medianScore,
        bucketSize,
        ...result,
        input,
        run,
      });
      setRunning(false);
    },
    [pushRun],
  );

  function getInput() {
    // Link loadouts get their stage and params replaced in place on edits.
    return {
      loadout: extractLoadoutFields(loadout),
      loadouts:
        stage.type === "linkContest"
          ? loadouts.map(extractLoadoutFields)
          : null,
      config,
      linkConfigs,
      enterPercents,
      // A lesson's lines and stat %, for its result.
      lesson: stage.lesson ? stage : null,
      idolId: config.idol.idolId || idolId,
      plan: config.idol.plan || plan,
    };
  }

  function failSimulation(err) {
    console.error(err);
    countUse("simulationFailed");
    // A worker that couldn't load (a deploy replaced its script) reloads the
    // page, which keeps the loadout in its URL, rather than reporting a crash.
    if (reloadForChunk(err)) return;
    // The count says how often; the report says why (its page has the loadout).
    sendCrashReport(err, "Simulation failed");
    setSimulatorData(null);
    setSimError(t("simulationFailed"));
  }

  // This browser ran the simulator this month (and week), and on this kind
  // of stage.
  function countSimulatorUser() {
    countMonthly("simulatorUser");
    countWeekly("User", entryRef.current);
    const stageEvent = simulatorStageEvent(stage.type);
    if (stageEvent) countMonthly(stageEvent);
  }

  function startManualPlay() {
    reportUse();
    countSimulatorUser();
    if (fromDex) countUse("dexSimulatorRun");
    countUse("manualPlayStarted");
    const input = getInput();
    pushRun({
      loadout: input.loadout,
      loadouts: input.loadouts,
      scores: null,
    });
    runManualPlay(input, newManualSeed(), []);
  }

  // Undo: the same play from the start on its seed, with every answer but
  // the last given back without asking, so it stops at the prompt before
  // with the same draws (ported from unoeins' contest player).
  function undoManualPlay() {
    const play = manualPlayRef.current;
    if (!play?.answers.length) return;
    countUse("manualPlayUndo");
    runManualPlay(play.input, play.seed, play.answers.slice(0, -1));
  }

  async function runManualPlay(input, seed, replay) {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const answers = [];
    manualPlayRef.current = { input, seed, answers };
    setRunning(true);
    setSimError(null);
    setPendingDecision(null);
    setCanUndo(false);
    if (!replay.length) setSimulatorData(null);

    try {
      const engine = new StageEngine(input.config, input.linkConfigs);

      const wrappedInputCallback = async (decision) => {
        const currentLogs = engine.logger.getLogs(decision.state);
        currentLogs[currentLogs.length - 1] = {
          ...currentLogs[currentLogs.length - 1],
          isPending: true,
        };
        setSimulatorData({ logs: currentLogs, input });
        setCanUndo(answers.length > 0);
        return await manualInputCallback(decision, controller.signal);
      };

      const ManualStrategy = STRATEGIES["ManualStrategy"];
      const strategy = new ManualStrategy(
        engine,
        replayingCallback(wrappedInputCallback, replay, answers),
        // Ask which card each random effect takes, to follow the game's.
        { pickRandom: true },
      );
      engine.strategy = strategy;

      resetRand(seed);
      const player = new StagePlayer(engine, strategy);
      const result = await player.play();
      setSimulatorData({ logs: result.logs, input });
      setCanUndo(answers.length > 0);
    } catch (err) {
      if (controller.signal.aborted) return;
      setPendingDecision(null);
      failSimulation(err);
    }
    setRunning(false);
  }

  const startSimulation = useCallback(() => runSimulationRef.current(), []);

  async function runSimulation({ auto = false } = {}) {
    if (!auto) {
      reportUse();
      countSimulatorUser();
      if (fromDex) countUse("dexSimulatorRun");
    }
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const input = getInput();
    setRunning(true);
    setSimError(null);
    progress.set(0);

    console.time("simulation");

    try {
      let result;
      const pDrinkTurns = await planPDrinks(input, controller.signal);
      if (controller.signal.aborted) return;
      input.plannedPDrinkTurns = plannedBySlot(
        input.loadout.pDrinkIds,
        pDrinkTurns,
      );
      if (SYNC) {
        result = await simulate(
          input.config,
          input.linkConfigs,
          strategy,
          numRuns,
          (completed) => progress.set(completed),
          pDrinkTurns,
        );
      } else {
        const results = await runOnWorkers(
          {
            idolStageConfig: input.config,
            linkConfigs: input.linkConfigs,
            strategyName: strategy,
            numRuns,
            pDrinkTurns,
          },
          (delta) => progress.set((p) => p + delta),
          controller.signal,
        );
        result = mergeResults(results);
      }
      if (controller.signal.aborted) return;
      startTransition(() => setResult(result, input));
    } catch (err) {
      console.timeEnd("simulation");
      if (controller.signal.aborted) return;
      failSimulation(err);
      setRunning(false);
    }
  }
  runSimulationRef.current = runSimulation;

  // The turn of each P-drink left on auto, planned before the runs (one
  // per drink the engine holds), or null when none is on auto.
  async function planPDrinks(input, signal) {
    if (!SYNC) {
      return planPDrinksOnWorkers(
        {
          idolStageConfig: input.config,
          linkConfigs: input.linkConfigs,
          strategyName: strategy,
        },
        signal,
      );
    }
    const engine = new StageEngine(input.config, input.linkConfigs);
    engine.strategy = new STRATEGIES[strategy](engine);
    return planPDrinkTurns(engine, engine.strategy);
  }

  // Cards, P-items and the P-idol shipped before the game showed them.
  const previewNames = useMemo(() => {
    const pIdol = PIdols.getById(config.idol.pIdolId);
    const names = [
      ...loadout.pItemIds.map((id) => PItems.getById(id)),
      ...loadout.skillCardIdGroups.flat().map((id) => SkillCards.getById(id)),
    ]
      .filter((entity) => entity?.preview)
      .map((entity) => entity.name);
    if (pIdol?.preview) names.unshift(pIdolLabel(pIdol.id));
    return [...new Set(names)];
  }, [config.idol.pIdolId, loadout.pItemIds, loadout.skillCardIdGroups]);

  return (
    <div id="simulator_loadout" className={styles.loadoutEditor}>
      <div className={styles.configurator}>
        <WhatsNewNote />
        {stage.preview && <Alert>{t("previewNote")}</Alert>}
        {previewNames.length > 0 && (
          <Alert>
            {t("entityPreviewNote", { names: previewNames.join("、") })}
          </Alert>
        )}
        <div className={styles.stageRow}>
          <StageSelect />
          <IdolRoadStageLines stage={stage} pIdolId={config.idol.pIdolId} />
        </div>
        <IdolRoadDataNotice stage={stage} pIdolId={config.idol.pIdolId} />
        {stage.type == "produceExam" && (
          <>
            <TurnOrder />
            <StageLesson />
            {!stage.lesson && <StageCheers />}
            <StagePDrinks
              plannedTurns={
                simulatorData?.input.config === config
                  ? simulatorData.input.plannedPDrinkTurns
                  : null
              }
            />
            <StageStartStamina />
          </>
        )}
        {stage.lesson ? (
          <Alert>{t("lessonParams")}</Alert>
        ) : stage.type !== "contest" ? (
          <p className={styles.percentHint}>{t("enterPercents")}</p>
        ) : (
          <div className={styles.percentRow}>
            <ButtonGroup
              selected={enterPercents ? "percent" : "count"}
              options={[
                { value: "count", label: <FaHashtag /> },
                { value: "percent", label: <FaPercent /> },
              ]}
              onChange={(v) => setEnterPercents(v === "percent")}
            />
            {!enterPercents && (
              <div className={styles.supportBonusInput}>
                <label>{t("supportBonus")}</label>
                <Input
                  type="number"
                  value={parseFloat(
                    ((loadout.supportBonus || 0) * 100).toFixed(2),
                  )}
                  onChange={(value) =>
                    setSupportBonus(parseFloat((value / 100).toFixed(4)))
                  }
                />
              </div>
            )}
          </div>
        )}
        {stage.type == "linkContest" && (
          <Alert variant="warning">{t("linkContestNote")}</Alert>
        )}
        {stage.type == "linkContest" ? (
          <div className={styles.loadoutTabs}>
            {loadouts.map((loadout, index) => (
              <div key={index} className={styles.loadoutTab}>
                <button
                  className={c(
                    styles.selectButton,
                    index === currentLoadoutIndex && styles.selectedTab,
                  )}
                  aria-pressed={index === currentLoadoutIndex}
                  onClick={() => {
                    setLoadout(loadouts[index]);
                    setCurrentLoadoutIndex(index);
                  }}
                >
                  {LINK_PHASES[index]}
                </button>
                {index === currentLoadoutIndex ? (
                  <LoadoutEditor
                    config={config}
                    idolId={config.idol.idolId || idolId}
                  />
                ) : (
                  <div
                    className={styles.loadoutSummary}
                    onClick={() => {
                      setLoadout(loadouts[index]);
                      setCurrentLoadoutIndex(index);
                    }}
                  >
                    <LoadoutSummary loadout={loadout} showStage={false} />
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <LoadoutEditor
            config={config}
            idolId={config.idol.idolId || idolId}
          />
        )}

        <div data-export-hide="true">
          <SimulatorSubTools defaultCardIds={config.defaultCardIds} />
        </div>

        <div className={styles.simControls} data-export-hide="true">
          <div className={styles.strategyPicker}>
            <StrategyPicker
              strategy={strategy}
              setStrategy={(value) => {
                abortRef.current?.abort();
                setSimulatorData(null);
                setSimError(null);
                setPendingDecision(null);
                setStrategy(value);
                setRunning(false);
              }}
            />
          </div>
          {strategy === "HeuristicStrategy" && (
            <div className={styles.numRunsRow}>
              <label>{t("numRuns")}</label>
              <span>{numRuns}</span>
              <input
                className={styles.numRunsSlider}
                style={{ "--fill": `${((numRuns - 1000) / 9000) * 100}%` }}
                type="range"
                value={numRuns}
                onChange={(e) => setNumRuns(parseInt(e.target.value, 10))}
                min={1000}
                max={10000}
                step={1000}
              />
            </div>
          )}
          {strategy === "ManualStrategy" && (
            <div className={styles.numRunsRow}>
              <Checkbox
                checked={showSuggestions}
                label={t("showSuggestions")}
                onChange={setShowSuggestions}
              />
            </div>
          )}
        </div>

        <div data-export-hide="true">
          {/* Someone opened a shared link: say so, and what to do with it. */}
          {sharedQuery &&
            strategy === "HeuristicStrategy" &&
            !simulatorData &&
            !running && (
              <Alert variant="info" className={styles.sharedNote}>
                {t("sharedNote", { simulate: t("simulate") })}
              </Alert>
            )}
          {strategy === "HeuristicStrategy" && (
            <SimulateButton
              running={running}
              numRuns={numRuns}
              progress={progress}
              onRun={startSimulation}
            />
          )}

          {strategy === "ManualStrategy" && (
            <Button style="blue" fill onClick={startManualPlay}>
              {running ? t("restart") : t("start")}
            </Button>
          )}
        </div>

        <div className={styles.subLinks} data-export-hide="true">
          <SimulatorButtons
            run={
              strategy === "HeuristicStrategy" &&
              !running &&
              simulatorData?.input.config === config &&
              simulatorData?.input.linkConfigs === linkConfigs
                ? simulatorData.run
                : null
            }
          />
        </div>
      </div>

      {!simulatorData && !simError && (
        <div className={styles.resultPlaceholder} />
      )}

      <div className={styles.resultColumn}>
        {strategy === "ManualStrategy" && simulatorData && (
          <ManualPlay
            logs={simulatorData.logs}
            pendingDecision={
              showSuggestions && suggestions?.decision === pendingDecision
                ? { ...pendingDecision, suggestions }
                : pendingDecision
            }
            onDecision={handleDecision}
            onUndo={canUndo ? undoManualPlay : null}
            undoLabel={t("undo")}
            idolId={simulatorData.input.idolId}
          />
        )}

        {strategy === "HeuristicStrategy" && simulatorData && (
          <SimulatorResult
            pending={running}
            data={simulatorData}
            config={config}
            stale={
              simulatorData.input.config !== config ||
              simulatorData.input.linkConfigs !== linkConfigs
            }
            enterPercents={simulatorData.input.enterPercents}
            idolId={simulatorData.input.idolId}
            plan={simulatorData.input.plan}
          />
        )}

        {!simulatorData && simError && (
          <Alert variant="danger" className={styles.resultError}>
            {simError}
          </Alert>
        )}

        {/* Under the result, in its column, so it never takes a column of its own. */}
        <div className={styles.stageSharedRuns} data-export-hide="true">
          <StageSharedRuns
            stageId={stage.id}
            perPIdol={stage.type == "idolRoad"}
            pIdolId={config.idol.pIdolId || null}
            yourRun={
              strategy === "HeuristicStrategy" &&
              !running &&
              simulatorData?.input.config === config &&
              simulatorData?.input.linkConfigs === linkConfigs
                ? simulatorData.run
                : null
            }
          />
        </div>
        <div className={styles.stageSharedRuns} data-export-hide="true">
          <StageSharedLoadouts stageId={stage.id} />
        </div>

        <a
          className={styles.updated}
          href="https://github.com/gakumas-tools/gakumas-tools/blob/master/gakumas-tools/simulator/CHANGELOG.md"
          target="_blank"
          data-export-hide="true"
        >
          {t("lastUpdated")}: {process.env.SIMULATOR_UPDATED}
        </a>
      </div>
    </div>
  );
}
