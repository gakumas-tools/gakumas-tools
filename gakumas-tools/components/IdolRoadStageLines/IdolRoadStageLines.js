import { memo, useContext } from "react";
import { useTranslations } from "next-intl";
import { FaChevronRight } from "react-icons/fa6";
import { IdolRoad, Stages } from "gakumas-data";
import Modal from "@/components/Modal";
import ModalContext from "@/contexts/ModalContext";
import { Link } from "@/i18n/routing";
import c from "@/utils/classNames";
import styles from "./IdolRoadStageLines.module.scss";

// An Idol Road stage's 応援/トラブル lines and stage P-item for the P-idol's
// おすすめ効果, or a contest stage's P-item, in in-game wording: a small chip
// beside the stage that opens them. Nothing for other stages, or when there
// are no lines.
function IdolRoadStageLines({ stage, pIdolId }) {
  const t = useTranslations("IdolRoadStageLines");
  const { setModal } = useContext(ModalContext);
  let title, label, branch;
  if (stage?.type === "idolRoad") {
    const effect = IdolRoad.getRecommendedEffect(pIdolId);
    branch = IdolRoad.getStageTexts(Number(stage.id)).find(
      (b) => b.recommendedEffect === effect,
    );
    title = t("title", { effect });
    label = `${t("support")}/${t("trouble")}`;
  } else if (stage?.type === "contest") {
    const lines = Stages.getTexts(Number(stage.id));
    branch = lines.length ? { lines } : null;
    title = t("contestTitle");
    label = t("pItem");
  }
  if (!branch) return null;

  return (
    <button
      type="button"
      className={styles.chip}
      title={title}
      aria-haspopup="dialog"
      data-export-hide="true"
      onClick={() =>
        setModal(
          <StageLinesModal
            title={title}
            lines={branch.lines}
            stageId={stage.id}
          />,
        )
      }
    >
      {label}
      <FaChevronRight aria-hidden="true" />
    </button>
  );
}

function StageLinesModal({ title, lines, stageId }) {
  const t = useTranslations("IdolRoadStageLines");
  const { closeModal } = useContext(ModalContext);
  return (
    <Modal>
      <h3>{title}</h3>
      <ul className={styles.lines}>
        {lines.map((line, i) => (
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
        href={`/dex/reference/stages/${stageId}`}
        onClick={closeModal}
      >
        {t("stagePage")}
      </Link>
    </Modal>
  );
}

export default memo(IdolRoadStageLines);
