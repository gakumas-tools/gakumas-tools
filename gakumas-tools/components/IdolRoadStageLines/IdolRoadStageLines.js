import { memo } from "react";
import { useTranslations } from "next-intl";
import { IdolRoad, Stages } from "gakumas-data";
import GuideSection from "@/components/CalculatorGuide/GuideSection";
import { Link } from "@/i18n/routing";
import c from "@/utils/classNames";
import styles from "./IdolRoadStageLines.module.scss";

// An Idol Road stage's 応援/トラブル lines and stage P-item for the P-idol's
// おすすめ効果, in in-game wording, so a player can see why a parameter
// jumps on a turn; for a contest stage, its stage P-item as the game words
// it. Nothing for other stages, or when there are no lines.
function IdolRoadStageLines({ stage, pIdolId }) {
  const t = useTranslations("IdolRoadStageLines");
  let title, branch;
  if (stage?.type === "idolRoad") {
    const effect = IdolRoad.getRecommendedEffect(pIdolId);
    branch = IdolRoad.getStageTexts(Number(stage.id)).find(
      (b) => b.recommendedEffect === effect,
    );
    title = t("title", { effect });
  } else if (stage?.type === "contest") {
    const lines = Stages.getTexts(Number(stage.id));
    branch = lines.length ? { lines } : null;
    title = t("contestTitle");
  }
  if (!branch) return null;

  return (
    <GuideSection title={title}>
      <ul className={styles.lines}>
        {branch.lines.map((line, i) => (
          <li key={i} className={styles.line}>
            <span className={styles.turn}>
              {line.turn != null && t("turnN", { n: line.turn })}
            </span>
            <span className={c(styles.tag, styles[line.kind])}>
              {line.kind && t(line.kind)}
            </span>
            {line.kind == "pItem" ? (
              <span lang="ja" className={styles.text}>
                <strong>{line.text.split("\n")[0]}</strong>
                <span className={styles.pItemText}>
                  {line.text.split("\n").slice(1).join("\n")}
                </span>
              </span>
            ) : (
              <span lang="ja" className={styles.text}>
                {line.text}
              </span>
            )}
          </li>
        ))}
      </ul>
      <Link
        className={styles.more}
        href={`/dex/reference/stages/${stage.id}`}
      >
        {t("stagePage")}
      </Link>
    </GuideSection>
  );
}

export default memo(IdolRoadStageLines);
