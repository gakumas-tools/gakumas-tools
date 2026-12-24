import { Fragment, memo, useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  FaChevronDown,
  FaCheck,
  FaEye,
  FaEyeSlash,
  FaLinkSlash,
  FaPenToSquare,
  FaRegFloppyDisk,
  FaRegTrashCan,
  FaShareNodes,
  FaUpload,
  FaXmark,
} from "react-icons/fa6";
import { SkillCards } from "gakumas-data";
import gkImg from "gakumas-images";
import { FALLBACK_STAGE, getStage } from "gakumas-loadout";
import Collapse from "@/components/Collapse";
import Image from "@/components/Image";
import LoadoutSummary from "@/components/LoadoutHistory/LoadoutSummary";
import { MAX_NAME_LENGTH } from "@/utils/apiValidation";
import c from "@/utils/classNames";
import { formatRelative } from "@/utils/simulationRun";
import { formatStageName } from "@/utils/stages";
import { chanceFromStats } from "@/utils/targetChance";
import useStoredTarget from "@/components/SimulatorResult/useStoredTarget";
import ActionIconList from "./ActionIconList";
import ActionsCell from "./ActionsCell";
import MiniBoxPlot from "./MiniBoxPlot";
import styles from "./SimulationRuns.module.scss";

const LINK_PHASES = ["OP", "MID", "ED"];

function CompareRow({
  run,
  xMin,
  xMax,
  ticks,
  current,
  showTime,
  onLoad,
  onSave,
  onRename,
  onDelete,
  shareId,
  onShare,
  onUnshare,
  listed,
  opened,
  onToggleListed,
  error,
}) {
  const t = useTranslations("CompareTab");
  const tStage = useTranslations("StageSummary");
  const tRun = useTranslations("SharedRun");
  const locale = useLocale();

  const { loadout, derived, stats, name, createdAt } = run;
  const [target] = useStoredTarget(loadout?.stageId);
  const reach = target ? chanceFromStats(stats, target) : null;

  const [editMode, setEditMode] = useState(null);
  const [draft, setDraft] = useState("");
  const [editError, setEditError] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const savingRef = useRef(false);
  const editSessionRef = useRef(0);
  const inputRef = useRef(null);
  const rowRef = useRef(null);

  useEffect(() => {
    if (editMode && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editMode]);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  useEffect(() => {
    if (!menuOpen) return;
    function handle(e) {
      if (rowRef.current && !rowRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("pointerdown", handle);
    return () => document.removeEventListener("pointerdown", handle);
  }, [menuOpen]);

  const stage = useMemo(() => {
    if (loadout.stageId === "custom") {
      return loadout.customStage || FALLBACK_STAGE;
    }
    return getStage(loadout.stageId, loadout.customStage);
  }, [loadout]);

  const signatureCard = derived?.signatureCardId
    ? SkillCards.getById(derived.signatureCardId)
    : null;

  function startSave() {
    setDraft(name || derived?.stageName || "");
    editSessionRef.current++;
    setEditError(null);
    setEditMode("save");
  }

  function startRename() {
    setDraft(name || "");
    editSessionRef.current++;
    setEditError(null);
    setEditMode("rename");
  }

  function cancelEdit() {
    editSessionRef.current++;
    setEditMode(null);
    setDraft("");
    setEditError(null);
  }

  async function confirmEdit() {
    const trimmed = draft.trim();
    if (!trimmed) {
      cancelEdit();
      return;
    }
    if (savingRef.current) return;
    savingRef.current = true;
    const session = editSessionRef.current;
    try {
      if (editMode === "save" && onSave) {
        await onSave(run, trimmed);
      } else if (editMode === "rename" && onRename) {
        await onRename(run, trimmed);
      }
      if (session === editSessionRef.current) cancelEdit();
    } catch (err) {
      console.error(err);
      if (session !== editSessionRef.current) return;
      setEditError(t(editMode === "save" ? "saveFailed" : "renameFailed"));
    } finally {
      savingRef.current = false;
    }
  }

  function handleKeyDown(e) {
    if (e.key === "Enter") {
      e.preventDefault();
      confirmEdit();
    } else if (e.key === "Escape") {
      e.preventDefault();
      cancelEdit();
    }
  }

  const closeMenuAfter = (fn) => () => {
    fn();
    setMenuOpen(false);
  };

  let items;
  if (editMode) {
    items = [
      { key: "confirm", icon: FaCheck, label: t("save"), onClick: confirmEdit },
      { key: "cancel", icon: FaXmark, label: t("cancel"), onClick: cancelEdit },
    ];
  } else {
    items = [];
    if (onLoad) {
      items.push({
        key: "load",
        icon: FaUpload,
        label: t("load"),
        onClick: closeMenuAfter(() => onLoad(run)),
      });
    }
    if (onRename && name) {
      items.push({
        key: "rename",
        icon: FaPenToSquare,
        label: t("edit"),
        onClick: closeMenuAfter(startRename),
      });
    }
    if (onSave) {
      items.push({
        key: "save",
        icon: FaRegFloppyDisk,
        label: t("save"),
        onClick: closeMenuAfter(startSave),
      });
    }
    if (onShare) {
      items.push({
        key: "share",
        icon: FaShareNodes,
        label: shareId ? t("copyLink") : t("share"),
        onClick: closeMenuAfter(async () => {
          if (await onShare(run)) setCopied(true);
        }),
      });
    }
    if (onToggleListed && shareId) {
      items.push({
        key: "listed",
        icon: listed ? FaEyeSlash : FaEye,
        label: listed ? t("unlistFromStage") : t("listOnStage"),
        onClick: closeMenuAfter(() => onToggleListed(run, !listed)),
      });
    }
    if (onUnshare && shareId) {
      items.push({
        key: "unshare",
        icon: FaLinkSlash,
        label: t("unshare"),
        onClick: closeMenuAfter(() => onUnshare(run)),
      });
    }
    if (onDelete) {
      items.push({
        key: "delete",
        icon: FaRegTrashCan,
        label: t("delete"),
        onClick: closeMenuAfter(() => onDelete(run)),
      });
    }
  }

  const relative = showTime && !editMode ? formatRelative(createdAt, locale) : null;
  const shownError = editError || error;

  return (
    <Fragment>
    <div
      ref={rowRef}
      className={c(
        styles.row,
        current && styles.rowCurrent,
        menuOpen && styles.rowMenuOpen,
        expanded && styles.rowExpanded
      )}
      data-run-id={run.id}
    >
      <div className={styles.expandCell}>
        <button
          type="button"
          className={styles.expandBtn}
          onClick={() => setExpanded((v) => !v)}
          title={expanded ? t("hideDetails") : t("showDetails")}
          aria-expanded={expanded}
        >
          <FaChevronDown className={styles.expandIcon} aria-hidden="true" />
        </button>
      </div>

      <div className={styles.cardCell}>
        {signatureCard ? (
          <Image
            src={gkImg(signatureCard).icon}
            width={36}
            height={36}
            alt={signatureCard.name}
            draggable={false}
          />
        ) : (
          <div className={styles.cardPlaceholder} />
        )}
      </div>

      <div className={styles.stageCell}>
        <div className={styles.tagRow}>
          {current && <span className={styles.tag}>{t("current")}</span>}
          {shareId && (
            <span className={styles.tag}>
              {listed ? t("listed") : t("shared")}
            </span>
          )}
          {shareId && opened?.count > 0 && (
            <span
              className={styles.opened}
              title={tRun(opened.more ? "openedByMore" : "openedBy", {
                count: opened.count,
              })}
            >
              <FaEye aria-hidden="true" />
              {opened.more ? `${opened.count}+` : opened.count}
              <span className={styles.srOnly}>
                {tRun(opened.more ? "openedByMore" : "openedBy", {
                  count: opened.count,
                })}
              </span>
            </span>
          )}
          {copied && <span className={styles.time}>{t("linkCopied")}</span>}
          {relative && <span className={styles.time}>{relative}</span>}
        </div>
        {editMode ? (
          <div className={styles.runNameRow}>
            <input
              ref={inputRef}
              className={styles.nameInput}
              value={draft}
              maxLength={MAX_NAME_LENGTH}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={t("savePrompt")}
            />
          </div>
        ) : name ? (
          <div
            className={onRename ? styles.runNameEditable : styles.runName}
            onClick={onRename ? startRename : undefined}
            title={onRename ? t("edit") : undefined}
          >
            {name}
          </div>
        ) : null}
        {shownError ? (
          <div className={styles.rowError} role="alert">
            {shownError}
          </div>
        ) : (
          <div className={styles.stageName}>
            {formatStageName(stage, tStage)}
          </div>
        )}
      </div>

      <div className={styles.plotCell}>
        {stats ? (
          <MiniBoxPlot
            stats={stats}
            xMin={xMin}
            xMax={xMax}
            ticks={ticks}
            highlight={current}
            target={target}
            reach={reach}
          />
        ) : (
          <div className={styles.noScores}>{t("noScores")}</div>
        )}
        {reach != null && (
          <div className={styles.reachMobile}>
            ≥{target.toLocaleString("en-US")} {Math.round(reach * 100)}%
          </div>
        )}
        <div className={styles.mobileActionsInline} aria-hidden={!menuOpen}>
          <ActionIconList items={items} />
        </div>
      </div>

      <div className={styles.numbersCell}>
        {stats ? (
          <>
            <div>
              <span className={styles.label}>{t("mean")}</span>{" "}
              {Math.round(stats.mean).toLocaleString("en-US")}
            </div>
            <div>
              <span className={styles.label}>{t("median")}</span>{" "}
              {Math.round(stats.median).toLocaleString("en-US")}
            </div>
            {reach != null && (
              <div
                title={t("reachTitle", { target: target.toLocaleString("en-US") })}
              >
                <span className={styles.label}>
                  ≥{target.toLocaleString("en-US")}
                </span>{" "}
                {Math.round(reach * 100)}%
              </div>
            )}
          </>
        ) : (
          <div>—</div>
        )}
      </div>

      <ActionsCell
        items={items}
        menuOpen={menuOpen}
        onToggle={() => setMenuOpen((v) => !v)}
        editMode={!!editMode}
      />
    </div>
    <div className={styles.fullRow}>
      <Collapse open={expanded} className={styles.expandedDetails}>
        {run.linkLoadouts?.length ? (
          run.linkLoadouts.map((ld, i) => (
            <div key={i} className={styles.expandedLinkLoadout}>
              <div className={styles.expandedLinkLabel}>
                {LINK_PHASES[i] || `#${i + 1}`}
              </div>
              <LoadoutSummary loadout={ld} showStage={i === 0} />
            </div>
          ))
        ) : (
          <LoadoutSummary loadout={run.loadout} />
        )}
      </Collapse>
    </div>
    </Fragment>
  );
}

export default memo(CompareRow);
