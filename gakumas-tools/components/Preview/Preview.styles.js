import {
  CARD_SHADOW,
  COLORS,
  FONT_FAMILY,
} from "@/components/OgImage/theme";
import { TEXT_FONT_FAMILY } from "@/utils/ogTextFont";
import { OG_SIZE } from "@/utils/og";

export const PREVIEW_PADDING = 16;
export const CARD_PADDING = 14;
export const ITEM_SIZE = 48;
export const CARD_SIZE = 68;
export const ICON_GAP = 6;
export const EDGE = 2;
const GROUP_GAP = 12;
const COST_GAP = 8;
const COST_HEIGHT = 24;
const FOOTER_GAP = 12;
export const FOOTER_SIZE = 20;
const FOOTER_HEIGHT = 22;
const STAGE_HEIGHT = 26;

const GROUP_WIDTH = CARD_SIZE * 6 + ICON_GAP * 5;
const COLUMN_GAP = 24;

function naturalSize(groupCount, isEmpty, columns, hasStage) {
  const rows = Math.ceil(groupCount / columns);
  const group =
    GROUP_GAP +
    CARD_SIZE +
    EDGE +
    (isEmpty ? 0 : COST_GAP + COST_HEIGHT + EDGE);
  return {
    width:
      PREVIEW_PADDING * 2 +
      CARD_PADDING * 2 +
      GROUP_WIDTH * columns +
      COLUMN_GAP * (columns - 1),
    height:
      PREVIEW_PADDING * 2 +
      CARD_PADDING * 2 +
      (hasStage ? STAGE_HEIGHT + GROUP_GAP : 0) +
      ITEM_SIZE +
      EDGE +
      group * rows +
      FOOTER_GAP +
      FOOTER_HEIGHT,
  };
}

export function previewLayout(groupCount, isEmpty, hasStage = false) {
  return [1, 2]
    .map((columns) => {
      const size = naturalSize(groupCount, isEmpty, columns, hasStage);
      const scale = Math.min(
        OG_SIZE.width / size.width,
        OG_SIZE.height / size.height,
      );
      return { ...size, scale };
    })
    .reduce((best, layout) => (layout.scale > best.scale ? layout : best));
}

const styles = {
  page: {
    justifyContent: "center",
    alignItems: "center",
  },
  preview: {
    display: "flex",
    flexDirection: "column",
    flexShrink: 0,
    gap: FOOTER_GAP,
    padding: PREVIEW_PADDING,
  },
  card: {
    display: "flex",
    flexDirection: "column",
    gap: GROUP_GAP,
    padding: CARD_PADDING,
    borderRadius: 18,
    backgroundColor: COLORS.panel,
    boxShadow: CARD_SHADOW,
  },
  groups: {
    display: "flex",
    flexWrap: "wrap",
    rowGap: GROUP_GAP,
    columnGap: COLUMN_GAP,
  },
  footer: {
    height: FOOTER_HEIGHT,
    padding: "0 4px",
  },
  row: { display: "flex", gap: ICON_GAP },
  stageRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: ICON_GAP * 2,
    fontFamily: `Inter, ${TEXT_FONT_FAMILY}, ${FONT_FAMILY}`,
  },
  runScore: {
    display: "flex",
    flexShrink: 0,
    alignItems: "baseline",
    gap: 8,
    color: COLORS.accentInk,
    fontSize: 24,
    fontWeight: 800,
  },
  runScoreLabel: { color: COLORS.muted, fontSize: 16, fontWeight: 700 },
  stageName: {
    display: "flex",
    flexShrink: 1,
    height: STAGE_HEIGHT,
    fontFamily: `Inter, ${TEXT_FONT_FAMILY}, ${FONT_FAMILY}`,
    alignItems: "center",
    color: COLORS.ink,
    fontSize: 22,
    fontWeight: 700,
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  itemsRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: ICON_GAP,
  },
  params: { display: "flex", flexShrink: 0, gap: 4 },
  param: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    minWidth: 36,
    height: 28,
    padding: "0 6px",
    borderRadius: 14,
    fontSize: 15,
    fontWeight: 700,
  },
  cardGroup: { display: "flex", flexDirection: "column", gap: COST_GAP },
  icon: {
    position: "relative",
    justifyContent: "center",
    backgroundColor: COLORS.panel,
    backgroundRepeat: "no-repeat",
  },
  empty: {
    display: "flex",
    flexShrink: 0,
    marginBottom: EDGE,
    border: `2px dashed ${COLORS.emptyBorder}`,
    backgroundColor: COLORS.emptyFill,
  },
  customizations: {
    position: "absolute",
    top: "60%",
    display: "flex",
    gap: "2px",
  },
  customization: {
    width: "20px",
    height: "20px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "50%",
    color: "white",
    fontSize: "14px",
    fontWeight: 600,
  },
  effect: {
    backgroundColor: "#ca5cfe",
    border: "1px solid #ebc1ff",
    boxShadow: "0 0 6px #ca5cfe",
  },
  cost: {
    backgroundColor: "#02e28f",
    border: "1px solid #4dfdbc",
    boxShadow: "0 0 6px #02e28f",
  },
  buff: {
    backgroundColor: "#09bfff",
    border: "1px solid #6fdaff",
    boxShadow: "0 0 6px #09bfff",
  },
  score: {
    backgroundColor: "#ff3482",
    border: "1px solid #ff9ac1",
    boxShadow: "0 0 6px #ff3482",
  },
  genki: {
    backgroundColor: "#00b1e2",
    border: "1px solid #49d8ff",
    boxShadow: "0 0 6px #00b1e2",
  },
  costChip: {
    alignItems: "center",
    fontFamily: `Inter, ${TEXT_FONT_FAMILY}, ${FONT_FAMILY}`,
    gap: 6,
    height: COST_HEIGHT,
    padding: "0 11px",
    backgroundColor: COLORS.fillMuted,
    color: COLORS.muted,
    fontSize: 13,
    fontWeight: 700,
  },
  costValue: { color: COLORS.ink },
  vocal: { backgroundColor: COLORS.vocalTint, color: COLORS.vocalInk },
  dance: { backgroundColor: COLORS.danceTint, color: COLORS.danceInk },
  visual: { backgroundColor: COLORS.visualTint, color: COLORS.visualInk },
  stamina: { backgroundColor: COLORS.staminaTint, color: COLORS.staminaInk },
};

export default styles;
