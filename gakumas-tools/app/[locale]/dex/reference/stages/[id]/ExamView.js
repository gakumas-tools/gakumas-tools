import { getTranslations } from "next-intl/server";
import { FaChevronLeft } from "react-icons/fa6";
import Button from "@/components/Button";
import { Link } from "@/i18n/routing";
import { examCheerLines } from "@/utils/examReference";
import { FROM_DEX } from "@/utils/shareUse";
import { stageTurns } from "@/utils/stageReference";
import styles from "../page.module.scss";

const PARAMS = ["vocal", "dance", "visual"];

// A produce exam's page: its turn split and its 応援 as recorded in the game,
// in the game's own wording. No criteria: an exam's score has no Vo/Da/Vi %.
export default async function ExamView({ exam, locale }) {
  const t = await getTranslations({ locale, namespace: "StagePage" });
  const tType = await getTranslations({ locale, namespace: "StageSelectModal" });
  const tDex = await getTranslations({ locale, namespace: "Dex" });
  const tPage = await getTranslations({ locale, namespace: "EntityPage" });
  const { counts, total } = stageTurns(exam);
  const cheers = examCheerLines(exam);

  return (
    <article className={styles.page}>
      <Link className={styles.back} href="/dex/reference/stages">
        <FaChevronLeft aria-hidden="true" />
        {tPage("back", { category: tDex("tabs.stages") })}
      </Link>

      <header className={styles.heading}>
        <h1 lang="ja">{exam.name}</h1>
        <div className={styles.tags}>
          <span className={styles.tag}>{tType("produceExam")}</span>
        </div>
      </header>

      <p className={styles.note}>{t("examNote")}</p>

      <table className={styles.table}>
        <thead>
          <tr>
            <th />
            {PARAMS.map((p) => (
              <th key={p} className={styles[p]}>
                {t(p)}
              </th>
            ))}
            <th>{t("total")}</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">{t("turns")}</th>
            {counts.map((n, i) => (
              <td key={i}>{n}</td>
            ))}
            <td>{total}</td>
          </tr>
        </tbody>
      </table>

      {cheers && (
        <section className={styles.section}>
          <h2>{t("support")}</h2>
          {cheers.length ? (
            <ul className={`${styles.list} ${styles.effectLines}`}>
              {cheers.map((line, i) => (
                <li key={i} className={styles.effectLine}>
                  <span lang="ja" className={styles.effectText}>
                    {line.text}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.note}>{t("examNoCheers")}</p>
          )}
        </section>
      )}

      <div className={styles.links}>
        <Button
          style="primary"
          href={`/simulator?stage=${exam.id}&from=${FROM_DEX}`}
          locale={locale}
          reload
        >
          {t("openSimulator")}
        </Button>
      </div>
    </article>
  );
}
