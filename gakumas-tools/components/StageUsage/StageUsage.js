"use client";
import { memo } from "react";
import { useTranslations } from "next-intl";
import { PItems, SkillCards } from "gakumas-data";
import EntityIcon from "@/components/EntityIcon";
import ProgressBar from "@/components/ProgressBar";
import { Link } from "@/i18n/routing";
import { countUse } from "@/utils/countUse";
import { EntityTypes } from "@/utils/entities";
import { pIdolPath } from "@/utils/pIdolReference";
import { referencePath } from "@/utils/referenceEntities";
import { pIdolLabel } from "@/utils/simulationRun";
import { getReferenceStage, stagePath } from "@/utils/stageReference";
import { formatStageNameText } from "@/utils/stages";
import styles from "./StageUsage.module.scss";

const SECTIONS = [
  {
    key: "pIdols",
    type: EntityTypes.P_IDOL,
    name: (id) => pIdolLabel(id),
    path: (id) => pIdolPath(id),
  },
  {
    key: "skillCards",
    type: EntityTypes.SKILL_CARD,
    name: (id) => SkillCards.getById(id)?.name,
    path: (id) => referencePath(EntityTypes.SKILL_CARD, id),
  },
  {
    key: "pItems",
    type: EntityTypes.P_ITEM,
    name: (id) => PItems.getById(id)?.name,
    path: (id) => referencePath(EntityTypes.P_ITEM, id),
  },
  {
    key: "stages",
    name: (id, tStage) => {
      const stage = getReferenceStage(id);
      return stage && formatStageNameText(stage, tStage);
    },
    path: (id) => stagePath(id),
  },
];

// What listed runs use, one list per kind, most used first, from
// tallyStageUsage: { runs, pIdols, skillCards, pItems }. A stage page shows
// every kind; a P-idol page leaves its own P-idol out (kinds), with its own
// note and count of taps (event). A card's page shows the P-idols and stages
// it's used with ({ runs, total, pIdols, stages }, total being every player
// in the runs read).
function StageUsage({
  usage,
  kinds = ["pIdols", "skillCards", "pItems"],
  note = "note",
  event = "stageUsageClicked",
}) {
  const t = useTranslations("StageUsage");
  const tStage = useTranslations("StageSummary");
  const counted = () => countUse(event);
  return (
    <div className={styles.usage}>
      <p className={styles.note}>{t(note, { runs: usage.runs, total: usage.total ?? usage.runs })}</p>
      {SECTIONS.filter(
        ({ key }) => kinds.includes(key) && usage[key]?.length,
      ).map(
        ({ key, type, name, path }) => (
          <div key={key} className={styles.kind}>
            <h3>{t(key)}</h3>
            <ul className={styles.rows}>
              {usage[key].map(({ id, count }) => (
                <li key={id}>
                  <Link className={styles.row} href={path(id)} onClick={counted}>
                    {type && (
                      <span className={styles.icon}>
                        <EntityIcon type={type} id={id} size="fill" />
                      </span>
                    )}
                    <span className={styles.body}>
                      <span className={styles.name}>{name(id, tStage)}</span>
                      <span className={styles.bar}>
                        <ProgressBar value={count} max={usage.runs} />
                        <span className={styles.count}>
                          {t("count", { count, runs: usage.runs })}
                        </span>
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ),
      )}
    </div>
  );
}

export default memo(StageUsage);
