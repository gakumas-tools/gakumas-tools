import { memo } from "react";
import { useTranslations } from "next-intl";
import { Idols, PIdols } from "gakumas-data";
import { CountOnClick } from "@/components/CountUse";
import PIdol from "@/components/PIdol";
import { Link } from "@/i18n/routing";
import { EntityTypes, isEntityHidden } from "@/utils/entities";
import { pIdolPath } from "@/utils/pIdolReference";
import styles from "./Welcome.module.scss";

const COUNT = 8;

// The newest P-idols in the data (highest ids first), so a returning player
// sees the latest update is already in. 14 = 根緒 亜紗里 (April Fools idol).
export function newestPIdols(count = COUNT) {
  return PIdols.getAll()
    .filter((p) => p.idolId != 14 && !isEntityHidden(EntityTypes.P_IDOL, p.id))
    .sort((a, b) => b.id - a.id)
    .slice(0, count);
}

function NewestPIdols() {
  const t = useTranslations("Welcome");
  const pIdols = newestPIdols();
  if (!pIdols.length) return null;

  return (
    <section className={styles.newest}>
      <h3>{t("newest")}</h3>
      <CountOnClick event="homeNewestClicked">
        <ul>
          {pIdols.map((p) => (
            <li key={p.id}>
              <Link
                href={pIdolPath(p.id)}
                aria-label={`${Idols.getById(p.idolId)?.name ?? ""} ${p.title}`}
              >
                <PIdol pIdolId={p.id} />
              </Link>
            </li>
          ))}
        </ul>
      </CountOnClick>
    </section>
  );
}

export default memo(NewestPIdols);
