import { Footer, Page } from "@/components/OgImage/parts";
import { SITE_HOST } from "@/components/OgImage/theme";
import PreviewPItems from "./PreviewPItems";
import PreviewSkillCardGroup from "./PreviewSkillCardGroup";
import { MAX_GROUPS } from "./previewIcons";
import styles, { FOOTER_SIZE } from "./Preview.styles";

// Vo, Da, Vi and 体力 in the order the share URL's params carry them, each
// in its parameter's colour. Bare numbers, as the simulator's inputs show
// them, so four fit beside four P-items.
const PARAM_KEYS = ["vocal", "dance", "visual", "stamina"];

export default function Preview({
  itemIds,
  skillCardIdGroups,
  customizationGroups,
  idolId,
  isEmpty,
  imageMap,
  layout,
  stageName,
  params,
  score,
  costLabel,
}) {
  return (
    <Page style={styles.page}>
      <div
        style={{
          ...styles.preview,
          width: layout.width,
          height: layout.height,
          transform: `scale(${layout.scale})`,
        }}
      >
        <div style={styles.card}>
          {stageName && (
            <div style={styles.stageRow}>
              <div style={styles.stageName}>{stageName}</div>
              {score && (
                <div style={styles.runScore}>
                  <span style={styles.runScoreLabel}>{score.label}</span>
                  <span>{score.value}</span>
                </div>
              )}
            </div>
          )}
          <div style={styles.itemsRow}>
            <PreviewPItems itemIds={itemIds} imageMap={imageMap} />
            {params && (
              <div style={styles.params}>
                {PARAM_KEYS.map((key, i) => (
                  <div key={key} style={{ ...styles.param, ...styles[key] }}>
                    {Math.round(params[i] ?? 0)}
                  </div>
                ))}
              </div>
            )}
          </div>
          <div style={styles.groups}>
            {skillCardIdGroups.slice(0, MAX_GROUPS).map((cards, groupIndex) => (
              <PreviewSkillCardGroup
                key={groupIndex}
                cards={cards}
                customizationGroup={customizationGroups?.[groupIndex]}
                idolId={idolId}
                isEmpty={isEmpty}
                imageMap={imageMap}
                costLabel={costLabel}
              />
            ))}
          </div>
        </div>
        <Footer size={FOOTER_SIZE} host={SITE_HOST} style={styles.footer} />
      </div>
    </Page>
  );
}
