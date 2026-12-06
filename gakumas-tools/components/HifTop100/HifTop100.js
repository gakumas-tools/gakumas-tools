"use client";
import { memo, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Idols } from "gakumas-data";
import gkImg from "gakumas-images";
import { HIF_TOP100_PLAYERS } from "@/utils/hifTop100";
import Alert from "@/components/Alert";
import EntityIcon from "@/components/EntityIcon";
import IconSelect from "@/components/IconSelect";
import ProgressBar from "@/components/ProgressBar";
import { countUse } from "@/utils/countUse";
import { EntityTypes } from "@/utils/entities";
import styles from "./HifTop100.module.scss";

const IDOL_OPTIONS = Idols.getAll().map((idol) => ({
  id: idol.id,
  iconSrc: gkImg(idol).icon,
  alt: idol.name,
}));

const SECTIONS = [
  { kind: "pItem", label: "pItems", type: EntityTypes.P_ITEM, key: "pItemId" },
  {
    kind: "memory",
    label: "memory",
    type: EntityTypes.SKILL_CARD,
    key: "skillCardId",
  },
  {
    kind: "customization",
    label: "customizations",
    type: EntityTypes.SKILL_CARD,
    key: "skillCardId",
  },
];

function Row({ row, type, idKey, idolId, players, t, tPlans }) {
  const id = row[idKey];
  const known =
    id != null &&
    (row.customizationName == null || row.customizationId != null);
  return (
    <li className={styles.row}>
      <div className={styles.icon}>
        <EntityIcon
          type={type}
          id={id}
          level={row.level}
          idolId={idolId}
          size="fill"
        />
      </div>
      <div className={styles.body}>
        <div className={styles.name}>
          {row.customizationName != null ? (
            <>
              <span>{row.cardName}</span>
              <span className={styles.customization}>
                {row.customizationName}
              </span>
            </>
          ) : (
            <>
              <span>
                {row.either ? row.name.replace(/ \(base\/\+\)$/, "") : row.name}
              </span>
              {row.plan && (
                <span className={styles.customization}>{tPlans(row.plan)}</span>
              )}
              {row.either && (
                <span className={styles.customization}>{t("either")}</span>
              )}
            </>
          )}
        </div>
        {!known && (
          <div className={styles.note}>
            {t(row.ambiguous ? "ambiguous" : "unknown")}
          </div>
        )}
        <div className={styles.bar}>
          <ProgressBar value={row.count} max={players} />
          <span className={styles.count}>
            {t("count", { count: row.count, players })}
          </span>
        </div>
      </div>
    </li>
  );
}

// What the top 100 of an H.I.F ranking run, per idol: one list per kind,
// most used first. byIdol is { [idolId]: { sample, groups } }.
function HifTop100({ byIdol, meta, initialIdolId }) {
  const t = useTranslations("HifTop100");
  const tPlans = useTranslations("Dex.plans");
  const [idolId, setIdolId] = useState(initialIdolId);
  useEffect(() => countUse("hifTop100Opened"), []);
  const data = byIdol[idolId];

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h2 className={styles.title}>{t("title")}</h2>
        <p className={styles.hint}>{t("hint")}</p>
        <dl className={styles.meta}>
          <div>
            <dt>{t("ranking")}</dt>
            <dd>
              {meta.ranking || t("notRead")}
              {meta.period && ` (${meta.period})`}
            </dd>
          </div>
          <div>
            <dt>{t("hif")}</dt>
            <dd>{meta.hif || t("notRead")}</dd>
          </div>
          <div>
            <dt>{t("readAt")}</dt>
            <dd>{data?.readAt || t("notRead")}</dd>
          </div>
        </dl>
        <IconSelect
          options={IDOL_OPTIONS.filter((option) => byIdol[option.id])}
          selected={idolId}
          onChange={(id) => id != null && setIdolId(id)}
        />
      </div>

      {!data ? (
        <div className={styles.empty}>
          <p>{t("noData")}</p>
        </div>
      ) : (
        <>
          {data.sample && <Alert variant="warning">{t("sample")}</Alert>}
          {data.players < HIF_TOP100_PLAYERS && (
            <p className={styles.hint}>
              {t("partial", { players: data.players })}
            </p>
          )}
          {SECTIONS.filter(({ kind }) => data.groups[kind].length).map(
            ({ kind, label, type, key }) => (
              <section key={kind} className={styles.section}>
                <h3 className={styles.heading}>{t(label)}</h3>
                <ul className={styles.rows}>
                  {data.groups[kind].map((row, i) => (
                    <Row
                      key={`${row.name}-${i}`}
                      row={row}
                      type={type}
                      idKey={key}
                      idolId={idolId}
                      players={data.players}
                      t={t}
                      tPlans={tPlans}
                    />
                  ))}
                </ul>
              </section>
            ),
          )}
        </>
      )}
    </div>
  );
}

export default memo(HifTop100);
