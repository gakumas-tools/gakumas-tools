"use client";
import { memo, useEffect, useMemo } from "react";
import { useTranslations } from "next-intl";
import ADDITIONS from "gakumas-data/json/additions.json";
import Alert from "@/components/Alert";
import Button from "@/components/Button";
import {
  additionsMark,
  additionsSince,
  resolveAdditions,
} from "@/utils/additions";
import { countUse } from "@/utils/countUse";
import usePersistedState from "@/utils/usePersistedState";
import styles from "./WhatsNewNote.module.scss";

const KINDS = ["pIdols", "skillCards", "pItems", "stages"];

// For a returning visitor: what the site added since they were last here,
// with a link to the What's new page. The mark of what they've seen stays in
// their browser only; a first visit sets it and shows nothing.
function WhatsNewNote() {
  const t = useTranslations("WhatsNew");
  const days = useMemo(() => resolveAdditions(ADDITIONS), []);
  const [mark, setMark, loaded] = usePersistedState("whatsNewMark", null);

  useEffect(() => {
    if (loaded && !mark?.date) setMark(additionsMark(days));
  }, [loaded, mark, days, setMark]);

  const counts = loaded ? additionsSince(days, mark) : null;
  const shown = counts?.total > 0;

  // Counted weekly with no ids (utils/featureUse.js): how often the note
  // shows, and whether players open What's new or dismiss it.
  useEffect(() => {
    if (shown) countUse("whatsNewShown");
  }, [shown]);

  if (!shown) return null;

  const seen = () => setMark(additionsMark(days));
  const open = () => {
    countUse("whatsNewClicked");
    seen();
  };
  const dismiss = () => {
    countUse("whatsNewDismissed");
    seen();
  };
  const list = KINDS.filter((k) => counts[k])
    .map((k) => t(`count.${k}`, { n: counts[k] }))
    .join(t("listSeparator"));

  return (
    <Alert variant="info">
      <div className={styles.note}>
        <span>
          {t("sinceLastVisit", { list })}
          {counts.previews > 0 && t("previewsAmong", { n: counts.previews })}
        </span>
        <span className={styles.actions}>
          <Button href="/dex/new" size="sm" onClick={open}>
            {t("see")}
          </Button>
          <Button size="sm" style="secondary" onClick={dismiss}>
            {t("dismiss")}
          </Button>
        </span>
      </div>
    </Alert>
  );
}

export default memo(WhatsNewNote);
