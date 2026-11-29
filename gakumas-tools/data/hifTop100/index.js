import SAKI from "./1.csv";
import HIF_TOP100_META from "./meta";

// One CSV per idol, keyed by the idol's id (gakumas-data idols.csv), as
// <idolId>.csv. A sample (made-up counts) is <idolId>.sample.csv with
// sample: true, so the page labels it; drop it when the real file lands.
// players is how many of the top 100 could be read for that idol (a hidden
// or unreadable entry is left out), and each count is out of it.
export const HIF_TOP100_BY_IDOL = {
  1: { records: SAKI, players: 100 },
};

export { HIF_TOP100_META };
