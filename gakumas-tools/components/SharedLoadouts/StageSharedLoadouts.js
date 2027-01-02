"use client";
import { memo, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { FaChevronDown } from "react-icons/fa6";
import c from "@/utils/classNames";
import { LOADOUT_MIN_OPENERS, SHARED_LOADOUT_DAYS } from "@/utils/shareUse";
import { isListableStageId } from "@/utils/stageListing";
import SharedLoadoutsList from "./SharedLoadoutsList";
import styles from "./SharedLoadouts.module.scss";

// The loadouts players are sharing for the stage being simulated. Closed
// until opened, so it costs nothing unless someone looks.
function StageSharedLoadouts({ stageId }) {
  const t = useTranslations("SharedLoadouts");
  const [open, setOpen] = useState(false);
  const [byStage, setByStage] = useState({});
  const [failed, setFailed] = useState(false);
  const loadouts = byStage[stageId];

  useEffect(() => {
    if (!open || !isListableStageId(stageId) || loadouts) return;
    let cancelled = false;
    setFailed(false);
    fetch(`/api/shared-loadouts?stage=${stageId}`)
      .then((res) => {
        if (!res.ok) throw new Error(`GET /api/shared-loadouts failed with ${res.status}`);
        return res.json();
      })
      .then((list) => {
        if (!cancelled) setByStage((cur) => ({ ...cur, [stageId]: list }));
      })
      .catch((err) => {
        console.error(err);
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [open, stageId, loadouts]);

  if (!isListableStageId(stageId)) return null;

  let body;
  if (failed) body = <p className={styles.note}>{t("failed")}</p>;
  else if (!loadouts) body = <p className={styles.note}>{t("loading")}</p>;
  else body = <SharedLoadoutsList loadouts={loadouts} />;

  return (
    <section className={styles.panel}>
      <button
        type="button"
        className={styles.toggle}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <span>{t("title")}</span>
        <FaChevronDown className={c(styles.chevron, open && styles.turned)} />
      </button>
      {open && (
        <div className={styles.body}>
          {body}
          <p className={styles.note}>{t("about", { days: SHARED_LOADOUT_DAYS, count: LOADOUT_MIN_OPENERS })}</p>
        </div>
      )}
    </section>
  );
}

export default memo(StageSharedLoadouts);
