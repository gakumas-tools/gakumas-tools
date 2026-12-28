import { getTranslations, setRequestLocale } from "next-intl/server";
import gkImg from "gakumas-images";
import Image from "@/components/Image";
import { Link } from "@/i18n/routing";
import {
  dexSectionTitle,
  generateMetadataForTool,
} from "@/utils/metadata";
import {
  groupedSupportCards,
  supportCardPath,
} from "@/utils/supportCardReference";
import styles from "../stages/page.module.scss";

export async function generateMetadata({ params }) {
  const { locale } = await params;
  return await generateMetadataForTool(
    "dex",
    locale,
    "/dex/reference/support-cards",
    {
      section: await dexSectionTitle(locale, "support-cards", { list: true }),
    },
  );
}

export default async function SupportCardsPage({ params }) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations({ locale, namespace: "SupportCardPage" });
  const t_dex = await getTranslations({ locale, namespace: "Dex" });
  const t_stagePage = await getTranslations({ locale, namespace: "StagePage" });

  return (
    <div className={styles.page}>
      <p>{t("listNote")}</p>
      {groupedSupportCards().map(({ type, supportCards }) => (
        <section key={type} className={styles.section}>
          <h2>{t(`types.${type}`)}</h2>
          <ul className={styles.list}>
            {supportCards.map((card) => (
              <li key={card.id}>
                <Link href={supportCardPath(card.id)} className={styles.row}>
                  <span lang="ja" className={styles.name}>
                    {gkImg(card).icon && (
                      <Image
                        src={gkImg(card).icon}
                        alt=""
                        width={32}
                        height={32}
                        style={{ objectFit: "cover" }}
                      />
                    )}
                    {card.name}
                  </span>
                  <span className={styles.turns}>
                    {card.rarity} · {t_dex(`plans.${card.plan}`)}
                    {card.preview &&
                      ` · ${t_stagePage("preview")}`}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
