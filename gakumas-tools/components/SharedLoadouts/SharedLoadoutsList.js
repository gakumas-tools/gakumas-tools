"use client";
import { memo, useMemo } from "react";
import { useTranslations } from "next-intl";
import LoadoutSummary from "@/components/LoadoutHistory/LoadoutSummary";
import { Link } from "@/i18n/routing";
import { countUse } from "@/utils/countUse";
import { previewLoadoutFromSearchParams } from "@/utils/previewLoadout";
import { FROM_SHARED_LOADOUTS } from "@/utils/shareUse";
import styles from "./SharedLoadouts.module.scss";

function parse(query) {
  try {
    return previewLoadoutFromSearchParams(new URLSearchParams(query));
  } catch {
    return null;
  }
}

// Loadouts from simulator links several people opened lately, most openers
// first ([{ query, sharedBy, openers, openersMore }], listSharedLoadouts):
// each shows who shared it, its P-items and cards, and opens in the
// simulator. sharedBy is the signed-in player who made and shared the link
// and asked to be named (setShareCredit); otherwise it's "a player".
function SharedLoadoutsList({ loadouts }) {
  const t = useTranslations("SharedLoadouts");
  const rows = useMemo(
    () =>
      loadouts
        .map((row) => ({ ...row, loadout: parse(row.query) }))
        .filter((row) => row.loadout),
    [loadouts],
  );
  if (!rows.length) return <p className={styles.note}>{t("empty")}</p>;
  return (
    <ol className={styles.list}>
      {rows.map(({ query, sharedBy, openers, openersMore, loadout }, i) => (
        <li key={query} className={styles.row}>
          <div className={styles.head}>
            <span className={styles.rank}>{i + 1}</span>
            <span className={styles.openers}>
              {openersMore
                ? t("openersMore", { count: openers })
                : t("openers", { count: openers })}
            </span>
            <Link
              className={styles.open}
              href={`/simulator?${query}&from=${FROM_SHARED_LOADOUTS}`}
              onClick={() => countUse("sharedLoadoutOpened")}
            >
              {t("openSimulator")}
            </Link>
          </div>
          <p className={styles.by}>
            {sharedBy ? t("sharedBy", { name: sharedBy }) : t("sharedByPlayer")}
          </p>
          <LoadoutSummary loadout={loadout} showStage={false} />
        </li>
      ))}
    </ol>
  );
}

export default memo(SharedLoadoutsList);
