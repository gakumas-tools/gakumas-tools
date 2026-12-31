import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { FaChevronLeft } from "react-icons/fa6";
import { Customizations, Descriptions } from "gakumas-data";
import gkImg from "gakumas-images";
import Image from "@/components/Image";
import StageUsage from "@/components/StageUsage";
import { Link } from "@/i18n/routing";
import c from "@/utils/classNames";
import { EntityTypes } from "@/utils/entities";
import { entityUsage, indexEntityUsage } from "@/utils/entityUsage";
import { connect } from "@/utils/mongodb";
import { generateMetadataForReference } from "@/utils/metadata";
import { getReferencePIdol, pIdolPath } from "@/utils/pIdolReference";
import { getReferenceEntity, referenceType } from "@/utils/referenceEntities";
import { listRecentRuns } from "@/utils/sharedRuns";
import { pIdolLabel } from "@/utils/simulationRun";
import { supportCardPath, supportCardsBringing } from "@/utils/supportCardReference";
import styles from "./page.module.scss";

export async function generateMetadata({ params }) {
  const { locale, type, id } = await params;
  const entity = getReferenceEntity(type, id);
  if (!entity) notFound();

  return await generateMetadataForReference(entity, type, locale);
}

// Every card's and P-item's tally from the newest listed runs, read once
// for all their pages and kept a few minutes: there are many pages and few
// new runs.
const USAGE_TTL_MS = 10 * 60 * 1000;
let usageIndex = null;

async function recentUsage() {
  if (usageIndex && Date.now() - usageIndex.at < USAGE_TTL_MS) {
    return usageIndex.index;
  }
  const { db } = await connect();
  const index = indexEntityUsage(await listRecentRuns(db));
  usageIndex = { at: Date.now(), index };
  return index;
}

// Who uses this skill card or P-item and with what, or null with too few
// players, another kind of entity, or no database.
async function usageOf(type, id) {
  try {
    return entityUsage(await recentUsage(), type, id);
  } catch (error) {
    console.error("Entity usage:", error.message);
    return null;
  }
}

export default async function EntityPage({ params }) {
  const { locale, type, id } = await params;
  setRequestLocale(locale);

  const entity = getReferenceEntity(type, id);
  if (!entity) notFound();

  const t = await getTranslations({ locale, namespace: "EntityPage" });
  const t_dex = await getTranslations({ locale, namespace: "Dex" });
  const t_stagePage = await getTranslations({ locale, namespace: "StagePage" });
  const category = t_dex(`tabs.${type}`);
  const { icon, details } = gkImg(entity);
  const description = Descriptions.get(entity);
  const ownerPIdol =
    entity.sourceType == "pIdol" ? getReferencePIdol(entity.pIdolId) : null;
  const customizations = (entity.availableCustomizations || []).map(
    Customizations.getById,
  );
  const entityType = referenceType(type);
  const supportCards = supportCardsBringing(entityType, entity.id);
  const usage =
    entityType == EntityTypes.SKILL_CARD || entityType == EntityTypes.P_ITEM
      ? await usageOf(entityType, entity.id)
      : null;

  return (
    <article className={styles.page}>
      <Link className={styles.back} href={`/dex/reference/${type}`}>
        <FaChevronLeft aria-hidden="true" />
        {t("back", { category })}
      </Link>

      <header className={styles.header}>
        {icon && (
          <div className={styles.icon}>
            <Image src={icon} alt="" fill sizes="80px" />
          </div>
        )}
        <div className={styles.heading}>
          <h1>{entity.name}</h1>
          <div className={styles.tags}>
            {entity.rarity && (
              <span className={styles.tag}>{entity.rarity}</span>
            )}
            {entity.plan && (
              <span className={styles.tag}>
                <Image
                  src={`/plans/${entity.plan}.png`}
                  alt=""
                  width={14}
                  height={14}
                />
                {t_dex(`plans.${entity.plan}`)}
              </span>
            )}
            {ownerPIdol && (
              <Link className={styles.tag} href={pIdolPath(ownerPIdol.id)}>
                {pIdolLabel(ownerPIdol.id)}
              </Link>
            )}
            {supportCards.map((card) => (
              <Link
                key={card.id}
                className={styles.tag}
                href={supportCardPath(card.id)}
              >
                {t("fromSupportCard", { name: card.name })}
              </Link>
            ))}
            {entity.unlockPlv > 1 && (
              <span className={styles.tag}>
                {t_dex("unlockPlv", { n: entity.unlockPlv })}
              </span>
            )}
            {entity.preview && (
              <span className={styles.tag}>{t_stagePage("preview")}</span>
            )}
          </div>
        </div>
      </header>

      {(description || details) && (
        <div className={styles.description}>
          {description ? (
            description.split("\n").map((line, i) => <p key={i}>{line}</p>)
          ) : (
            <div className={styles.crop}>
              <Image src={details} alt={entity.name} width={500} height={215} />
            </div>
          )}
        </div>
      )}

      {customizations.length > 0 && (
        <section className={styles.section}>
          <h2>{t("customizations")}</h2>
          <ul className={styles.c11ns}>
            {customizations.map((c11n) => (
              <li key={c11n.id} className={c(styles.c11n, styles[c11n.type])}>
                <span className={styles.name}>{c11n.name}</span>
                <span className={styles.max}>
                  {t_dex("maxTimes", { n: c11n.max })}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {usage && (
        <section className={styles.section}>
          <h2>{t("usedWith")}</h2>
          <StageUsage
            usage={{ ...usage, runs: usage.players }}
            kinds={["pIdols", "stages"]}
            note="entityNote"
            event="entityUsageClicked"
          />
        </section>
      )}
    </article>
  );
}
