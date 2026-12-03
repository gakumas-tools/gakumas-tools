import { memo } from "react";
import { SkillCards } from "gakumas-data";
import gkImg from "gakumas-images";
import Image from "@/components/Image";
import styles from "./SimulatorLogs.module.scss";

function AddCard({ id, level, idolId, text }) {
  const skillCard = SkillCards.getAtLevel(id, level);
  return (
    <div className={styles.event}>
      <span className={styles.eventLabel}>{text}</span>
      <Image
        src={gkImg(skillCard, idolId).icon}
        width={22}
        height={22}
        alt=""
      />
      {skillCard.name}
    </div>
  );
}

export default memo(AddCard);
