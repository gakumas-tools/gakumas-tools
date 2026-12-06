import { useMemo } from "react";
import { useTranslations } from "next-intl";
import EntityBank from "@/components/EntityBank";
import Modal from "@/components/Modal";
import { EntityTypes } from "@/utils/entities";

// Which skill card a random effect added (花萌ゆ季節, 初星スペシャル青汁), as
// the game showed it: one of the cards the effect can add. The blank cell
// leaves it random.
export default function NewCardModal({ decision, onDecision, idolId }) {
  const t = useTranslations("stage");
  const { cards } = decision;
  const filters = useMemo(
    () => [{ callback: (entity) => cards.includes(entity.id) }],
    [cards],
  );

  return (
    <Modal dismissable={false}>
      <h3>{t("selectAddedCard")}</h3>
      <EntityBank
        type={EntityTypes.SKILL_CARD}
        filters={filters}
        progressive
        onClick={(entity) => {
          const index = cards.indexOf(entity.id);
          onDecision(index >= 0 ? [index] : []);
        }}
      />
    </Modal>
  );
}
