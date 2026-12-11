import { Footer, Page } from "@/components/OgImage/parts";
import { SITE_HOST } from "@/components/OgImage/theme";
import PreviewPItems from "./PreviewPItems";
import PreviewSkillCardGroup from "./PreviewSkillCardGroup";
import { MAX_GROUPS } from "./previewIcons";
import styles, { FOOTER_SIZE } from "./Preview.styles";

// Vo, Da, Vi and 体力 in the order the share URL's params carry them, each
// in its parameter's colour.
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
          {stageName && <div style={styles.stageName}>{stageName}</div>}
          <div style={styles.itemsRow}>
            <PreviewPItems itemIds={itemIds} imageMap={imageMap} />
            {params && (
              <div style={styles.params}>
                {PARAM_KEYS.map((key, i) => (
                  <div key={key} style={{ ...styles.param, ...styles[key] }}>
                    {(params[i] ?? 0).toLocaleString("en")}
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
              />
            ))}
          </div>
        </div>
        <Footer size={FOOTER_SIZE} host={SITE_HOST} style={styles.footer} />
      </div>
    </Page>
  );
}
