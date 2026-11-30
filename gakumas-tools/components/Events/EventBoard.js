import { memo } from "react";
import { useTranslations } from "next-intl";
import Table from "@/components/Table";
import styles from "./Events.module.scss";

// An event's board: each account's best, as the site's replay scored it.
function EventBoard({ board }) {
  const t = useTranslations("Events");

  if (!board.length) return <p className={styles.hint}>{t("boardEmpty")}</p>;
  return (
    <Table
      className={styles.board}
      headers={[t("rank"), t("player"), t("score")]}
      widths={["15%", "55%", "30%"]}
      rows={board.map(({ rank, name, score }) => [
        rank,
        name ?? t("noName"),
        score.toLocaleString(),
      ])}
    />
  );
}

export default memo(EventBoard);
