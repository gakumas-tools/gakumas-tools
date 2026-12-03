"use client";
import { memo, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { FaArrowRight, FaLock, FaXmark } from "react-icons/fa6";
import { PIdols } from "gakumas-data";
import gkImg from "gakumas-images";
import { IdolConfig, IdolStageConfig, StageConfig } from "gakumas-engine";
import Button from "@/components/Button";
import ButtonGroup from "@/components/ButtonGroup";
import EntityIcon from "@/components/EntityIcon";
import EntityPickerModal from "@/components/EntityPickerModal";
import IconButton from "@/components/IconButton";
import Image from "@/components/Image";
import Modal from "@/components/Modal";
import ProgressBar from "@/components/ProgressBar";
import DataContext from "@/contexts/DataContext";
import LoadoutContext from "@/contexts/LoadoutContext";
import ModalContext from "@/contexts/ModalContext";
import { scoreLoadoutsOnWorkers } from "@/simulator/workerPool";
import c from "@/utils/classNames";
import { countUse } from "@/utils/countUse";
import { EntityTypes } from "@/utils/entities";
import { explore } from "@/utils/loadoutExplorer/explore";
import {
  exploreMemoryPairs,
  memoryPairs,
} from "@/utils/loadoutExplorer/memoryPairs";
import {
  applyMoves,
  defaultLocks,
  loadoutIdentity,
  memoryCandidates,
  planCandidates,
  singleMoves,
} from "@/utils/loadoutExplorer/moves";
import { pickablePItem } from "@/utils/pItemSlots";
import styles from "./LoadoutExplorerModal.module.scss";

const STRATEGY = "HeuristicStrategy";
const BUDGET_SECONDS = 30;

const signed = (n) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(Math.round(n)).toLocaleString()}`;

// The id and カスタム in a slot of the loadout ("c<group>.<index>" or "i<index>").
function slotContent(loadout, slot) {
  if (slot[0] == "i") return { type: EntityTypes.P_ITEM, id: loadout.pItemIds[+slot.slice(1)] };
  const [g, i] = slot.slice(1).split(".").map(Number);
  return {
    type: EntityTypes.SKILL_CARD,
    id: loadout.skillCardIdGroups[g][i],
    customizations: loadout.customizationGroups[g]?.[i],
  };
}

// A memory in a result row: its P-idol's icon, its name and its role.
function MemoryLine({ memory, role }) {
  const pIdol = PIdols.getById(memory.pIdolId);
  return (
    <div className={styles.move}>
      <div className={styles.icon}>
        {pIdol && (
          <Image src={gkImg(pIdol).icon} width={36} height={36} alt={pIdol.title} />
        )}
      </div>
      <span className={styles.memoryName}>
        <span className={styles.role}>{role}</span> {memory.name}
      </span>
    </div>
  );
}

function LoadoutExplorerModal() {
  const t = useTranslations("LoadoutExplorerModal");
  const { loadout, stage, setLoadout, setMemoryPair } =
    useContext(LoadoutContext);
  const { status } = useSession();
  const { memories, memoriesLoading, fetchMemories } = useContext(DataContext);
  const [mode, setMode] = useState("swaps");
  const { setModal, closeModal } = useContext(ModalContext);
  const [locks, setLocks] = useState(() => defaultLocks(loadout));
  const [cards, setCards] = useState([]);
  const [pItemIds, setPItemIds] = useState([]);
  const [planAdded, setPlanAdded] = useState(false);
  const [progress, setProgress] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const abortRef = useRef(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  useEffect(() => {
    if (status == "authenticated" && !memories.length) fetchMemories();
  }, [status]);

  const identity = useMemo(() => loadoutIdentity(loadout), [loadout]);
  const idolId = PIdols.getById(identity.pIdolId)?.idolId;
  const candidates = { cards, pItemIds };
  const swapCount = singleMoves(loadout, candidates, { locks }).length;
  const pairCount = useMemo(
    () => memoryPairs(memories, stage.plan).length,
    [memories, stage],
  );
  const running = !!progress;
  const count = mode == "swaps" ? swapCount : pairCount;

  const switchMode = (next) => {
    if (running) return;
    setMode(next);
    setResult(null);
    setError(null);
  };

  const toggleLock = (slot) =>
    setLocks((cur) => {
      const next = new Set(cur);
      next.has(slot) ? next.delete(slot) : next.add(slot);
      return next;
    });

  const pickCard = (index) =>
    setModal(
      <EntityPickerModal
        type={EntityTypes.SKILL_CARD}
        id={cards[index]?.id}
        customizations={cards[index]?.customizations}
        onPick={(card) =>
          setCards((cur) => {
            const next = [...cur];
            next[index] = { customizations: next[index]?.customizations || {}, id: card.id };
            return next;
          })
        }
        onCustomize={(customizations) =>
          setCards((cur) => cur.map((c, i) => (i == index ? { ...c, customizations } : c)))
        }
      />,
    );

  const pickPItem = (index) =>
    setModal(
      <EntityPickerModal
        type={EntityTypes.P_ITEM}
        id={pItemIds[index]}
        onPick={(item) =>
          setPItemIds((cur) => {
            const next = [...cur];
            next[index] = item.id;
            return next;
          })
        }
        filters={[{ callback: (e) => pickablePItem(e, false) }]}
      />,
    );

  const addFromMemories = () => {
    countUse("explorerMemoryCandidates");
    const next = memoryCandidates(loadout, memories, { cards, pItemIds });
    setCards(next.cards);
    setPItemIds(next.pItemIds);
  };

  const addPlanCards = () => {
    countUse("explorerPlanCandidates");
    const next = planCandidates(
      loadout,
      { cards, pItemIds },
      { produceExam: !!stage.produceExamId },
    );
    setCards(next.cards);
    setPItemIds(next.pItemIds);
    setPlanAdded(true);
  };

  const clearCandidates = () => {
    setCards([]);
    setPItemIds([]);
    setPlanAdded(false);
  };

  async function run() {
    const swaps = mode == "swaps";
    countUse(swaps ? "explorerRun" : "explorerPairsRun");
    const controller = new AbortController();
    abortRef.current = controller;
    setResult(null);
    setError(null);
    const stageConfig = new StageConfig(stage);
    const toConfig = (l) =>
      new IdolStageConfig(new IdolConfig(l), stageConfig, l.enterPercents);
    let phase = { name: swaps ? "singles" : "pairs", count };
    setProgress({ phase, done: 0, total: 1 });
    try {
      const options = {
        budgetSeconds: BUDGET_SECONDS,
        isCancelled: () => controller.signal.aborted,
        onPhase: (name, count) => {
          phase = { name, count };
          setProgress({ phase, done: 0, total: 1 });
        },
        scoreBatch: (loadouts, seed, runs) =>
          scoreLoadoutsOnWorkers(
            {
              idolStageConfigs: loadouts.map(toConfig),
              linkConfigs: null,
              strategyName: STRATEGY,
              seed,
              runs,
            },
            ({ done, total }) => setProgress({ phase, done, total }),
            controller.signal,
          ),
      };
      const found = swaps
        ? await explore(loadout, candidates, { ...options, locks })
        : await exploreMemoryPairs(loadout, memories, stage, options);
      if (found) setResult({ ...found, mode });
    } catch (e) {
      if (!controller.signal.aborted) {
        console.error(e);
        setError(t("failed"));
      }
    } finally {
      if (abortRef.current == controller) abortRef.current = null;
      setProgress(null);
    }
  }

  const apply = ({ config }) => {
    if (result.mode == "swaps") {
      countUse("explorerApplied");
      setLoadout(applyMoves(loadout, config));
    } else {
      countUse("explorerPairsApplied");
      setMemoryPair(config.main, config.sub);
    }
    closeModal();
  };

  const slotIcon = (slot, content) => (
    <div key={slot} className={c(styles.slot, styles.icon, locks.has(slot) && styles.locked)}>
      <EntityIcon
        {...content}
        idolId={idolId}
        size="fill"
        onClick={running ? undefined : () => toggleLock(slot)}
        showEmptyPlaceholder
      />
      {locks.has(slot) && <FaLock className={styles.lockBadge} aria-label={t("locked")} />}
    </div>
  );

  const current = result?.rows.find((r) => r.current);
  const rows = result?.rows.filter((r) => !r.current) || [];

  return (
    <Modal dismissable={!running}>
      <h3>{t("title")}</h3>
      <div className={styles.body}>
        <ButtonGroup
          className={styles.modes}
          selected={mode}
          options={[
            { value: "swaps", label: t("modeSwaps") },
            { value: "memories", label: t("modeMemories") },
          ]}
          onChange={switchMode}
        />
        <p className={styles.help}>
          {mode == "swaps" ? t("help") : t("pairsHelp")}
        </p>

        {mode == "swaps" ? (
          <>
            <h4 className={styles.heading}>{t("loadout")}</h4>
            <p className={styles.hint}>{t("lockHint")}</p>
            <div className={styles.slots}>
              {loadout.pItemIds.map((id, i) =>
                slotIcon(`i${i}`, { type: EntityTypes.P_ITEM, id }),
              )}
            </div>
            {loadout.skillCardIdGroups.map((group, g) => (
              <div key={g} className={styles.slots}>
                {group.map((_, i) => slotIcon(`c${g}.${i}`, slotContent(loadout, `c${g}.${i}`)))}
              </div>
            ))}

            <h4 className={styles.heading}>{t("candidates")}</h4>
            <p className={styles.hint}>{t("candidateHint")}</p>
            <div className={styles.slots}>
              {cards.map((card, i) => (
                <div key={`c${i}`} className={styles.candidate}>
                  <div className={styles.icon}>
                    <EntityIcon
                      type={EntityTypes.SKILL_CARD}
                      id={card.id}
                      customizations={card.customizations}
                      idolId={idolId}
                      size="fill"
                      onClick={running ? undefined : () => pickCard(i)}
                    />
                  </div>
                  <IconButton
                    icon={FaXmark}
                    size="small"
                    disabled={running}
                    ariaLabel={t("remove")}
                    onClick={() => setCards((cur) => cur.filter((_, k) => k != i))}
                  />
                </div>
              ))}
              {pItemIds.map((id, i) => (
                <div key={`i${i}`} className={styles.candidate}>
                  <div className={styles.icon}>
                    <EntityIcon
                      type={EntityTypes.P_ITEM}
                      id={id}
                      size="fill"
                      onClick={running ? undefined : () => pickPItem(i)}
                    />
                  </div>
                  <IconButton
                    icon={FaXmark}
                    size="small"
                    disabled={running}
                    ariaLabel={t("remove")}
                    onClick={() => setPItemIds((cur) => cur.filter((_, k) => k != i))}
                  />
                </div>
              ))}
            </div>
            {planAdded && <p className={styles.hint}>{t("planHint")}</p>}
            <div className={styles.actions}>
              <Button size="sm" disabled={running} onClick={() => pickCard(cards.length)}>
                {t("addCard")}
              </Button>
              <Button size="sm" disabled={running} onClick={() => pickPItem(pItemIds.length)}>
                {t("addPItem")}
              </Button>
              {status == "authenticated" && (
                <Button
                  size="sm"
                  disabled={running || memoriesLoading || !memories.length}
                  onClick={addFromMemories}
                >
                  {t("addFromMemories")}
                </Button>
              )}
              <Button size="sm" disabled={running || planAdded} onClick={addPlanCards}>
                {t("addPlanCards")}
              </Button>
              {cards.length + pItemIds.length > 1 && (
                <Button size="sm" disabled={running} onClick={clearCandidates}>
                  {t("removeAll")}
                </Button>
              )}
            </div>
          </>
        ) : status != "authenticated" ? (
          <p className={styles.hint}>{t("signIn")}</p>
        ) : memoriesLoading ? (
          <p className={styles.hint}>{t("loadingMemories")}</p>
        ) : (
          <p className={styles.hint}>
            {t("pairsHint", { memories: memories.length, pairs: pairCount })}
          </p>
        )}

        {running ? (
          <div className={styles.progress}>
            <p>
              {t(`phase.${progress.phase.name}`, { count: progress.phase.count })}
            </p>
            <ProgressBar value={progress.done} max={progress.total} />
            <Button fill onClick={() => abortRef.current?.abort()}>
              {t("cancel")}
            </Button>
          </div>
        ) : mode == "memories" && status != "authenticated" ? null : (
          <Button style="primary" fill disabled={!count} onClick={run}>
            {t(mode == "swaps" ? "start" : "startPairs", { count })}
          </Button>
        )}
        {error && <p className={styles.error}>{error}</p>}

        {result && (
          <div className={styles.results}>
            <h4 className={styles.heading}>{t("results")}</h4>
            {!rows.length && (
              <p className={styles.hint}>
                {result.mode == "swaps" ? t("noSwaps") : t("noPairs")}
              </p>
            )}
            {current && (
              <p className={styles.hint}>
                {t("currentMean", { score: Math.round(current.mean).toLocaleString(), runs: result.runs })}
              </p>
            )}
            {rows.map((row, k) => (
              <div key={k} className={c(styles.row, row.better && styles.better)}>
                <div className={styles.moves}>
                  {result.mode == "memories" ? (
                    <>
                      <MemoryLine memory={row.config.main} role={t("slot", { number: 1 })} />
                      <MemoryLine memory={row.config.sub} role={t("slot", { number: 2 })} />
                    </>
                  ) : row.config.map((move) => {
                    const old = slotContent(loadout, move.slot);
                    return (
                      <div key={move.slot} className={styles.move}>
                        <div className={styles.icon}>
                          <EntityIcon {...old} idolId={idolId} size="fill" showEmptyPlaceholder />
                        </div>
                        <FaArrowRight className={styles.arrow} aria-hidden="true" />
                        <div className={styles.icon}>
                          <EntityIcon
                            type={old.type}
                            id={move.id}
                            customizations={move.customizations}
                            idolId={idolId}
                            size="fill"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className={styles.delta}>
                  <span className={styles.deltaValue}>{signed(row.delta)}</span>
                  <span className={styles.interval}>
                    {t("interval", { low: signed(row.low), high: signed(row.high) })}
                  </span>
                  <span className={styles.verdict}>
                    {row.better ? t("better") : t("notClear")}
                  </span>
                </div>
                <Button size="sm" style={row.better ? "primary" : "default"} onClick={() => apply(row)}>
                  {t("apply")}
                </Button>
              </div>
            ))}
            <p className={styles.caveat}>{t("caveat")}</p>
          </div>
        )}
      </div>
    </Modal>
  );
}

export default memo(LoadoutExplorerModal);
