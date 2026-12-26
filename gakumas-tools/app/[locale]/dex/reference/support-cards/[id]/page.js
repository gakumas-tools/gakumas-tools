import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { FaChevronLeft } from "react-icons/fa6";
import gkImg from "gakumas-images";
import Image from "@/components/Image";
import { Link } from "@/i18n/routing";
import { EntityTypes } from "@/utils/entities";
import { generateMetadataForSupportCard } from "@/utils/metadata";
import { referencePath } from "@/utils/referenceEntities";
import {
  getReferenceSupportCard,
  supportCardBrings,
} from "@/utils/supportCardReference";
import entityStyles from "../../[type]/[id]/page.module.scss";
import styles from "../../p-idols/[id]/page.module.scss";

export async function generateMetadata({ params }) {
  const { locale, id } = await params;
  const card = getReferenceSupportCard(id);
  if (!card) notFound();

  return await generateMetadataForSupportCard(card, locale);
}

function Lines({ lines }) {
  return (
    <div lang="ja" className={styles.entityText}>
      {lines.map((line, i) => (
        <p key={i}>{line}</p>
      ))}
    </div>
  );
}

export default async function SupportCardPage({ params }) {
  const { locale, id } = await params;
  setRequestLocale(locale);

  const card = getReferenceSupportCard(id);
  if (!card) notFound();

  const t = await getTranslations({ locale, namespace: "SupportCardPage" });
  const t_dex = await getTranslations({ locale, namespace: "Dex" });
  const t_stagePage = await getTranslations({ locale, namespace: "StagePage" });
  const { skillCard, pItem } = supportCardBrings(card);
  const { icon } = gkImg(card);

  return (
    <article className={entityStyles.page}>
      <Link className={entityStyles.back} href="/dex/reference/support-cards">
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
          <h1 lang="ja">{card.name}</h1>
          <div className={entityStyles.tags}>
            <span className={entityStyles.tag}>{card.rarity}</span>
            <span className={entityStyles.tag}>{t(`types.${card.type}`)}</span>
            <span className={entityStyles.tag}>
              <Image
                src={`/plans/${card.plan}.png`}
                alt=""
                width={14}
                height={14}
              />
              {t_dex(`plans.${card.plan}`)}
            </span>
            {card.preview && (
              <span className={entityStyles.tag}>{t_stagePage("preview")}</span>
            )}
          </div>
        </div>
      </header>

      {card.skillCardSupport && (
        <section className={entityStyles.section}>
          <h2>{t("skillCardSupport")}</h2>
          <Lines lines={[card.skillCardSupport]} />
        </section>
      )}

      <section className={entityStyles.section}>
        <h2>{t("events")}</h2>
        <Lines lines={card.events} />
        {(skillCard || pItem) && (
          <ul className={styles.links}>
            {skillCard && (
              <li>
                <Link
                  className={styles.link}
                  href={referencePath(EntityTypes.SKILL_CARD, skillCard.id)}
                >
                  {skillCard.name}
                </Link>
              </li>
            )}
            {pItem && (
              <li>
                <Link
                  className={styles.link}
                  href={referencePath(EntityTypes.P_ITEM, pItem.id)}
                >
                  {pItem.name}
                </Link>
              </li>
            )}
          </ul>
        )}
      </section>

      <section className={entityStyles.section}>
        <h2>{t("abilities")}</h2>
        <p className={styles.entityText}>
          {t("readAt", { level: card.level, limitBreak: card.limitBreak })}
        </p>
        <Lines lines={card.abilities} />
      </section>
    </article>
  );
}
