import { memo } from "react";
import { useLocale, useTranslations } from "next-intl";
import Button from "@/components/Button";
import { CountOnClick } from "@/components/CountUse";
import StageSummary from "@/components/StageSelect/StageSummary";
import { Link } from "@/i18n/routing";
import { stagePath } from "@/utils/stageReference";
import { currentSeason } from "@/utils/stageListing";
import styles from "./Welcome.module.scss";

function CurrentSeason() {
  const t = useTranslations("Welcome");
  const tStage = useTranslations("StagePage");
  const locale = useLocale();
  const current = currentSeason();
  if (!current) return null;
  const { season, stages } = current;

  return (
    <section className={styles.season}>
      <h3>{t("season", { season })}</h3>
      <CountOnClick event="homeSeasonClicked">
        <ul>
          {stages.map((stage) => (
            <li key={stage.id} className={styles.seasonStage}>
              <Link href={stagePath(stage.id)} className={styles.seasonStageLink}>
                <StageSummary stage={stage} />
              </Link>
              <div className={styles.seasonStageLinks}>
                <Button
                  style="primary"
                  size="sm"
                  href={`/simulator?stage=${stage.id}`}
                  locale={locale}
                  reload
                >
                  {tStage("openSimulator")}
                </Button>
                <Button size="sm" href={`/shared?stage=${stage.id}&sort=top`}>
                  {tStage("sharedRuns")}
                </Button>
              </div>
            </li>
          ))}
        </ul>
        <div className={styles.seasonBoard}>
          <Button size="sm" href={`/shared?season=${season}`}>
            {tStage("seasonBoard", { season })}
          </Button>
        </div>
      </CountOnClick>
    </section>
  );
}

export default memo(CurrentSeason);
