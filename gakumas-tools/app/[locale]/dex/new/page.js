import { getTranslations, setRequestLocale } from "next-intl/server";
import { Idols } from "gakumas-data";
import gkImg from "gakumas-images";
import Image from "@/components/Image";
import StageSummary from "@/components/StageSelect/StageSummary";
import ADDITIONS from "gakumas-data/json/additions.json";
import { Link } from "@/i18n/routing";
import {
  additionsPage,
  newestNames,
  resolveAdditions,
} from "@/utils/additions";
import { EntityTypes, resolveEntityIcon } from "@/utils/entities";
import { generateMetadataForTool } from "@/utils/metadata";
import { pIdolPath } from "@/utils/pIdolReference";
import { referencePath } from "@/utils/referenceEntities";
import { pIdolLabel } from "@/utils/simulationRun";
import { stagePath } from "@/utils/stageReference";
import styles from "./page.module.scss";

const DAYS = resolveAdditions(ADDITIONS);

export async function generateMetadata({ params }) {
  const { locale } = await params;
  // ja leads with the newest names, which players search on an update day.
  const t = await getTranslations({ locale, namespace: "WhatsNew" });
  const names = newestNames(DAYS, (p) => pIdolLabel(p.id));
  const extraDescription =
    t.has("metaNewest") && names.length
      ? t("metaNewest", { names: names.join(t("listSeparator")) })
      : "";
  return await generateMetadataForTool("whatsNew", locale, "/dex/new", {
    extraDescription,
  });
}

const cardPath = (e) => referencePath(EntityTypes.SKILL_CARD, e.id);
const itemPath = (e) => referencePath(EntityTypes.P_ITEM, e.id);

// A day's entries as they came: each P-idol with the skill card and P-item
// that are its own, then whatever cards and P-items are left over.
function groupDay(day) {
  const own = new Set();
  const pIdols = day.pIdols.map((pIdol) => {
    const mine = (e) => e.pIdolId == pIdol.id && (own.add(e), true);
    return {
      pIdol,
      idol: Idols.getById(pIdol.idolId),
      skillCards: day.skillCards.filter(mine),
      pItems: day.pItems.filter(mine),
    };
  });
  return {
    pIdols,
    skillCards: day.skillCards.filter((e) => !own.has(e)),
    pItems: day.pItems.filter((e) => !own.has(e)),
    stages: day.stages,
  };
}

function Icon({ src, alt, size }) {
  return (
    <span className={styles.icon} style={{ width: size }}>
      {src && <Image src={src} alt={alt} fill sizes={`${size}px`} />}
    </span>
  );
}

// Items can share a name across plans (メダルもじゃ（黄） has one each for
// センス, ロジック and アノマリー), so each entry shows its plan.
function Entry({ href, src, name, plan, planName, size = 44 }) {
  return (
    <Link className={styles.entry} href={href}>
      <Icon src={src} alt="" size={size} />
      <span className={styles.entryName}>{name}</span>
      {plan && plan != "free" && (
        <Image
          className={styles.plan}
          src={`/plans/${plan}.png`}
          alt={planName}
          title={planName}
          width={16}
          height={16}
        />
      )}
    </Link>
  );
}

function PIdolEntry({ pIdol, idol, skillCards, pItems, planName }) {
  return (
    <li className={styles.pIdol}>
      <Link className={styles.pIdolHead} href={pIdolPath(pIdol.id)}>
        <Icon src={resolveEntityIcon(pIdol)} alt="" size={56} />
        <span className={styles.pIdolName}>
          <span className={styles.idolName}>{idol?.name}</span>
          <span className={styles.pIdolTitle}>{pIdol.title}</span>
        </span>
      </Link>
      {(skillCards.length > 0 || pItems.length > 0) && (
        <ul className={styles.pIdolOwn}>
          {skillCards.map((e) => (
            <li key={`c${e.id}`}>
              <Entry
                href={cardPath(e)}
                src={gkImg(e).icon}
                name={e.name}
                plan={e.plan}
                planName={planName(e.plan)}
                size={32}
              />
            </li>
          ))}
          {pItems.map((e) => (
            <li key={`i${e.id}`}>
              <Entry
                href={itemPath(e)}
                src={gkImg(e).icon}
                name={e.name}
                plan={e.plan}
                planName={planName(e.plan)}
                size={32}
              />
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

function Kind({ label, children }) {
  return (
    <div className={styles.kind}>
      <h3>{label}</h3>
      {children}
    </div>
  );
}

export default async function WhatsNewPage({ params, searchParams }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const query = await searchParams;
  const t = await getTranslations({ locale, namespace: "WhatsNew" });
  const t_dex = await getTranslations({ locale, namespace: "Dex" });
  const planName = (plan) => plan && t_dex(`plans.${plan}`);
  const { days, page, pages } = additionsPage(DAYS, Number(query.page));
  const dayFormat = new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    weekday: "short",
    timeZone: "UTC",
  });
  const yearFormat = new Intl.DateTimeFormat(locale, {
    year: "numeric",
    timeZone: "UTC",
  });

  return (
    <article className={styles.page}>
      <header className={styles.header}>
        <h1>{t.has("heading") ? t("heading") : t("title")}</h1>
        <p>{t("intro")}</p>
      </header>

      {days.map((day) => {
        const g = groupDay(day);
        const date = day.date && new Date(`${day.date}T00:00:00Z`);
        return (
          <section key={day.date ?? "new"} className={styles.day}>
            <h2 className={styles.date}>
              {date ? (
                <time dateTime={day.date}>
                  <span>{dayFormat.format(date)}</span>
                  <span className={styles.year}>{yearFormat.format(date)}</span>
                </time>
              ) : (
                t("justAdded")
              )}
            </h2>
            <div className={styles.dayBody}>
              {g.pIdols.length > 0 && (
                <Kind label={t_dex("tabs.p-idols")}>
                  <ul className={styles.pIdols}>
                    {g.pIdols.map((p) => (
                      <PIdolEntry key={p.pIdol.id} {...p} planName={planName} />
                    ))}
                  </ul>
                </Kind>
              )}
              {g.skillCards.length > 0 && (
                <Kind label={t_dex("tabs.skill-cards")}>
                  <ul className={styles.entries}>
                    {g.skillCards.map((e) => (
                      <li key={e.id}>
                        <Entry
                          href={cardPath(e)}
                          src={gkImg(e).icon}
                          name={e.name}
                          plan={e.plan}
                          planName={planName(e.plan)}
                        />
                      </li>
                    ))}
                  </ul>
                </Kind>
              )}
              {g.pItems.length > 0 && (
                <Kind label={t_dex("tabs.p-items")}>
                  <ul className={styles.entries}>
                    {g.pItems.map((e) => (
                      <li key={e.id}>
                        <Entry
                          href={itemPath(e)}
                          src={gkImg(e).icon}
                          name={e.name}
                          plan={e.plan}
                          planName={planName(e.plan)}
                        />
                      </li>
                    ))}
                  </ul>
                </Kind>
              )}
              {g.stages.length > 0 && (
                <Kind label={t_dex("tabs.stages")}>
                  <ul className={styles.stages}>
                    {g.stages.map((stage) => (
                      <li key={stage.id}>
                        <Link className={styles.stage} href={stagePath(stage.id)}>
                          <StageSummary stage={stage} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </Kind>
              )}
            </div>
          </section>
        );
      })}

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
