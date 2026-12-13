import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { FaChevronLeft } from "react-icons/fa6";
import { Descriptions, Idols } from "gakumas-data";
import gkImg from "gakumas-images";
import { CountOnView } from "@/components/CountUse";
import Image from "@/components/Image";
import StageUsage from "@/components/StageUsage";
import { HIF_TOP100_BY_IDOL } from "@/data/hifTop100";
import { Link } from "@/i18n/routing";
import { EntityTypes, resolveEntityIcon } from "@/utils/entities";
import { localePath } from "@/utils/localeUrls";
import { generateMetadataForPIdol } from "@/utils/metadata";
import { connect } from "@/utils/mongodb";
import {
  getReferencePIdol,
  otherPIdols,
  pIdolEntities,
  pIdolSimulatorQuery,
  pIdolPath,
  pIdolRoadStages,
} from "@/utils/pIdolReference";
import { referencePath } from "@/utils/referenceEntities";
import { STAGE_RUNS_MAX, listPIdolRuns } from "@/utils/sharedRuns";
import { pIdolLabel } from "@/utils/simulationRun";
import { stagePath } from "@/utils/stageReference";
import { tallyStageUsage } from "@/utils/stageUsage";
import { formatStageNameText } from "@/utils/stages";
import entityStyles from "../../[type]/[id]/page.module.scss";
import styles from "./page.module.scss";

export async function generateMetadata({ params }) {
  const { locale, id } = await params;
  const pIdol = getReferencePIdol(id);
  if (!pIdol) notFound();

  return await generateMetadataForPIdol(pIdol, locale);
}

// What players' listed runs with this P-idol use besides its own card and
// P-item, or null with too few runs or no database.
async function pIdolUsage(pIdolId) {
  try {
    const { db } = await connect();
    return tallyStageUsage(await listPIdolRuns(db, pIdolId, STAGE_RUNS_MAX));
  } catch (error) {
    console.error("P-idol usage:", error.message);
    return null;
  }
}

function EntityRow({ entity, type, idolId }) {
  const description = Descriptions.get(entity);
  const icon = gkImg(entity, idolId).icon;
  return (
    <li className={styles.entity}>
      <Link className={styles.entityLink} href={referencePath(type, entity.id)}>
        {icon && (
          <span className={styles.entityIcon}>
            <Image src={icon} alt="" fill sizes="48px" />
          </span>
        )}
        <span className={styles.entityName}>{entity.name}</span>
      </Link>
      {description && (
        <div className={styles.entityText}>
          {description.split("\n").map((line, i) => (
            <p key={i}>{line}</p>
          ))}
        </div>
      )}
    </li>
  );
}

export default async function PIdolPage({ params }) {
  const { locale, id } = await params;
  setRequestLocale(locale);

  const pIdol = getReferencePIdol(id);
  if (!pIdol) notFound();

  const t = await getTranslations({ locale, namespace: "PIdolPage" });
  const t_dex = await getTranslations({ locale, namespace: "Dex" });
  const t_stagePage = await getTranslations({ locale, namespace: "StagePage" });
  const t_stage = await getTranslations({ locale, namespace: "StageSummary" });
  const idolName = Idols.getById(pIdol.idolId)?.name || "";
  const { icon } = gkImg(pIdol);
  const { skillCards, pItems } = pIdolEntities(pIdol.id);
  const roadStages = pIdolRoadStages(pIdol.id);
  const others = otherPIdols(pIdol);
  const simulatorQuery = pIdolSimulatorQuery(pIdol.id);
  const hasTop100 = !!HIF_TOP100_BY_IDOL[pIdol.idolId];
  const usage = await pIdolUsage(pIdol.id);

  return (
    <article className={entityStyles.page}>
      <CountOnView event="pIdolPageOpened" />
      <Link className={entityStyles.back} href="/dex/collection/p-idols">
        <FaChevronLeft aria-hidden="true" />
        {t("back")}
      </Link>

      <header className={entityStyles.header}>
        {icon && (
          <div className={entityStyles.icon}>
            <Image src={icon} alt="" fill sizes="80px" />
          </div>
        )}
        <div className={entityStyles.heading}>
          <h1>{pIdolLabel(pIdol.id)}</h1>
          <div className={entityStyles.tags}>
            {pIdol.rarity && (
              <span className={entityStyles.tag}>{pIdol.rarity}</span>
            )}
            {pIdol.plan && (
              <span className={entityStyles.tag}>
                <Image
                  src={`/plans/${pIdol.plan}.png`}
                  alt=""
                  width={14}
                  height={14}
                />
                {t_dex(`plans.${pIdol.plan}`)}
              </span>
            )}
            {pIdol.recommendedEffect && (
              <span className={entityStyles.tag}>
                {t_stagePage("recommendedEffect", {
                  effect: pIdol.recommendedEffect,
                })}
              </span>
            )}
            {pIdol.preview && (
              <span className={entityStyles.tag}>{t_stagePage("preview")}</span>
            )}
          </div>
        </div>
      </header>

      {simulatorQuery && (
        // A full page load: the loadout is read from the URL only when the
        // site first loads, so a client-side navigation would open it empty.
        <a
          className={styles.link}
          href={localePath(locale, `/simulator?${simulatorQuery}`)}
        >
          {t("simulate")}
        </a>
      )}

      {skillCards.length > 0 && (
        <section className={entityStyles.section}>
          <h2>{t("skillCards")}</h2>
          <ul className={styles.entities}>
            {skillCards.map((card) => (
              <EntityRow
                key={card.id}
                entity={card}
                type={EntityTypes.SKILL_CARD}
                idolId={pIdol.idolId}
              />
            ))}
          </ul>
        </section>
      )}

      {pItems.length > 0 && (
        <section className={entityStyles.section}>
          <h2>{t("pItems")}</h2>
          <ul className={styles.entities}>
            {pItems.map((item) => (
              <EntityRow
                key={item.id}
                entity={item}
                type={EntityTypes.P_ITEM}
                idolId={pIdol.idolId}
              />
            ))}
          </ul>
        </section>
      )}

      {usage && (usage.skillCards.length > 0 || usage.pItems.length > 0) && (
        <section className={entityStyles.section}>
          <h2>{t("mostUsed")}</h2>
          <StageUsage
            usage={usage}
            kinds={["skillCards", "pItems"]}
            note="pIdolNote"
            event="pIdolUsageClicked"
          />
        </section>
      )}

      {roadStages.length > 0 && (
        <section className={entityStyles.section}>
          <h2>{t("idolRoad")}</h2>
          <ul className={styles.links}>
            {roadStages.map((stage) => (
              <li key={stage.id}>
                <Link
                  className={styles.link}
                  href={stagePath(stage.id)}
                >
                  {formatStageNameText(stage, t_stage)}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {hasTop100 && (
        <section className={entityStyles.section}>
          <h2>{t("top100")}</h2>
          <Link
            className={styles.link}
            href={{ pathname: "/hif-top100", query: { idol: String(pIdol.idolId) } }}
          >
            {t("top100Link", { idol: idolName })}
          </Link>
        </section>
      )}

      {others.length > 0 && (
        <section className={entityStyles.section}>
          <h2>{t("others", { idol: idolName })}</h2>
          <ul className={styles.others}>
            {others.map((p) => {
              const otherIcon = resolveEntityIcon(p);
              return (
                <li key={p.id}>
                  <Link className={styles.other} href={pIdolPath(p.id)}>
                    {otherIcon && (
                      <span className={styles.entityIcon}>
                        <Image src={otherIcon} alt="" fill sizes="48px" />
                      </span>
                    )}
                    <span className={styles.otherName}>
                      <span className={styles.rarity}>{p.rarity}</span>
                      {p.title}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </article>
  );
}
