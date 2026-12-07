import { getTranslations, setRequestLocale } from "next-intl/server";
import { Idols } from "gakumas-data";
import gkImg from "gakumas-images";
import Image from "@/components/Image";
import ADDITIONS from "gakumas-data/json/additions.json";
import { Link } from "@/i18n/routing";
import { additionsPage, resolveAdditions } from "@/utils/additions";
import { EntityTypes, resolveEntityIcon } from "@/utils/entities";
import { generateMetadataForTool } from "@/utils/metadata";
import { pIdolPath } from "@/utils/pIdolReference";
import { referencePath } from "@/utils/referenceEntities";
import { stagePath } from "@/utils/stageReference";
import { formatStageNameText } from "@/utils/stages";
import styles from "./page.module.scss";

export async function generateMetadata({ params }) {
  const { locale } = await params;

  return await generateMetadataForTool("whatsNew", locale, "/dex/new");
}

const DAYS = resolveAdditions(ADDITIONS);

function pIdolName(pIdol) {
  const idol = Idols.getById(pIdol.idolId);
  return `${idol?.name || ""} ${pIdol.title || ""}`.trim();
}

function Icons({ entities, type, href, name, icon }) {
  return (
    <ul className={styles.icons}>
      {entities.map((entity) => (
        <li key={entity.id}>
          <Link className={styles.icon} href={href(entity)} title={name(entity)}>
            {icon(entity) && (
              <Image src={icon(entity)} alt={name(entity)} fill sizes="56px" />
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default async function WhatsNewPage({ params, searchParams }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const query = await searchParams;
  const t = await getTranslations({ locale, namespace: "WhatsNew" });
  const t_dex = await getTranslations({ locale, namespace: "Dex" });
  const t_stage = await getTranslations({ locale, namespace: "StageSummary" });
  const { days, page, pages } = additionsPage(DAYS, Number(query.page));
  const dateFormat = new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "short",
    timeZone: "UTC",
  });

  const sections = (day) => [
    {
      key: "p-idols",
      entities: day.pIdols,
      href: (p) => pIdolPath(p.id),
      name: pIdolName,
      icon: (p) => resolveEntityIcon(p),
    },
    {
      key: "skill-cards",
      entities: day.skillCards,
      href: (e) => referencePath(EntityTypes.SKILL_CARD, e.id),
      name: (e) => e.name,
      icon: (e) => gkImg(e).icon,
    },
    {
      key: "p-items",
      entities: day.pItems,
      href: (e) => referencePath(EntityTypes.P_ITEM, e.id),
      name: (e) => e.name,
      icon: (e) => gkImg(e).icon,
    },
  ];

  return (
    <article className={styles.page}>
      <header className={styles.header}>
        <h1>{t("title")}</h1>
        <p>{t("intro")}</p>
      </header>

      {days.map((day) => (
        <section key={day.date ?? "new"} className={styles.day}>
          <h2>
            {day.date
              ? dateFormat.format(new Date(`${day.date}T00:00:00Z`))
              : t("justAdded")}
          </h2>
          {sections(day)
            .filter((s) => s.entities.length)
            .map((s) => (
              <div key={s.key} className={styles.kind}>
                <h3>
                  {t_dex(`tabs.${s.key}`)} · {s.entities.length}
                </h3>
                <Icons {...s} />
              </div>
            ))}
          {day.stages.length > 0 && (
            <div className={styles.kind}>
              <h3>
                {t_dex("tabs.stages")} · {day.stages.length}
              </h3>
              <ul className={styles.stages}>
                {day.stages.map((stage) => (
                  <li key={stage.id}>
                    <Link href={stagePath(stage.id)}>
                      {formatStageNameText(stage, t_stage)}
                      {/* Each Idol Road branch has its own STAGE 1-10. */}
                      {stage.type == "idolRoad" &&
                        stage.plan &&
                        ` · ${t_dex(`plans.${stage.plan}`)}`}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      ))}

      {pages > 1 && (
        <nav className={styles.pages} aria-label={t("pages")}>
          {page > 1 && (
            <Link href={page == 2 ? "/dex/new" : `/dex/new?page=${page - 1}`}>
              {t("newer")}
            </Link>
          )}
          <span>{t("pageOf", { page, pages })}</span>
          {page < pages && (
            <Link href={`/dex/new?page=${page + 1}`}>{t("older")}</Link>
          )}
        </nav>
      )}
      {page == pages && <p className={styles.note}>{t("firstDay")}</p>}
    </article>
  );
}
