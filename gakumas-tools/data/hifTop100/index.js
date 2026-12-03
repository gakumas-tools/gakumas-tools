import SAKI from "./1.csv";
import TEMARI from "./2.csv";
import KOTONE from "./3.csv";
import MAO from "./4.csv";
import LILJA from "./5.csv";
import CHINA from "./6.csv";
import SUMIKA from "./7.csv";
import HIRO from "./8.csv";
import RINAMI from "./9.csv";
import UME from "./10.csv";
import SENA from "./11.csv";
import MISUZU from "./12.csv";
import TSUBAME from "./13.csv";
import HIF_TOP100_META from "./meta";

// One CSV per idol, keyed by the idol's id (gakumas-data idols.csv), as
// <idolId>.csv. A sample (made-up counts) is <idolId>.sample.csv with
// sample: true, so the page labels it; drop it when the real file lands.
// players is how many of the top 100 could be read for that idol (a hidden
// or unreadable entry is left out), and each count is out of it. readAt
// is the JST date that idol's top 100 were read.
export const HIF_TOP100_BY_IDOL = {
  1: { records: SAKI, players: 100, readAt: "2026-11-29" },
  2: { records: TEMARI, players: 99, readAt: "2026-11-29" },
  3: { records: KOTONE, players: 99, readAt: "2026-11-29" },
  4: { records: MAO, players: 100, readAt: "2026-11-29" },
  5: { records: LILJA, players: 99, readAt: "2026-11-29–30" },
  6: { records: CHINA, players: 97, readAt: "2026-11-29–30" },
  7: { records: SUMIKA, players: 96, readAt: "2026-11-29" },
  8: { records: HIRO, players: 98, readAt: "2026-11-29" },
  9: { records: RINAMI, players: 100, readAt: "2026-11-29–30" },
  10: { records: UME, players: 99, readAt: "2026-11-29–30" },
  11: { records: SENA, players: 98, readAt: "2026-11-29" },
  12: { records: MISUZU, players: 100, readAt: "2026-11-29" },
  13: { records: TSUBAME, players: 100, readAt: "2026-11-29" },
};

export { HIF_TOP100_META };
