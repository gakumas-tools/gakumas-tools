import PREVIEWS from "../csv/previews.csv";

// Rows shipped from a stream or お知らせ before the game has shown them on
// screen: the site marks them as not yet confirmed in game. A release's
// confirm PR removes each row once the game shows the entity.
const ids = (type) =>
  new Set(PREVIEWS.filter((row) => row.type === type).map((row) => row.id));

export const PREVIEW_CARD_IDS = ids("skillCard");
export const PREVIEW_ITEM_IDS = ids("pItem");
export const PREVIEW_P_IDOL_IDS = ids("pIdol");
export const PREVIEW_SUPPORT_CARD_IDS = ids("supportCard");
