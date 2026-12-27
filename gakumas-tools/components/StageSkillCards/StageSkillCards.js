import { memo, useContext } from "react";
import EntityIcon from "@/components/EntityIcon";
import ModalContext from "@/contexts/ModalContext";
import { EntityTypes } from "@/utils/entities";
import { pickableInStage, stageSourceTypes } from "@/utils/scenarioEntities";
import styles from "./StageSkillCards.module.scss";
import EntityPickerModal from "../EntityPickerModal";

function StageSkillCards({
  skillCardIds,
  customizations,
  replaceSkillCardId,
  swapSkillCardIds,
  replaceCustomizations,
  indications,
  idolId,
  size,
  groupIndex = 0,
  stage,
}) {
  const { setModal } = useContext(ModalContext);

  return (
    <div className={styles.stageSkillCards}>
      {skillCardIds.map((skillCardId, index) => (
        <EntityIcon
          key={`${index}_${skillCardId}`}
          type={EntityTypes.SKILL_CARD}
          id={skillCardId}
          index={groupIndex * 6 + index}
          customizations={customizations?.[index]}
          indications={indications?.[index]}
          onClick={() =>
            setModal(
              <EntityPickerModal
                type={EntityTypes.SKILL_CARD}
                id={skillCardId}
                customizations={customizations?.[index]}
                filters={[{ callback: (e) => pickableInStage(e, stage) }]}
                sourceTypes={stageSourceTypes(stage)}
                onPick={(card) =>
                  replaceSkillCardId(groupIndex * 6 + index, card.id)
                }
                onCustomize={
                  replaceCustomizations
                    ? (customs) =>
                        replaceCustomizations(groupIndex * 6 + index, customs)
                    : null
                }
              />
            )
          }
          onSwap={swapSkillCardIds}
          idolId={idolId}
          size={size}
          showEmptyPlaceholder
        />
      ))}
    </div>
  );
}

export default memo(StageSkillCards);
