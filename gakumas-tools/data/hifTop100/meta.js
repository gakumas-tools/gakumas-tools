// Which H.I.F ranking the CSVs were read from, and when. Placeholders until
// the first real read: the page shows "not read yet" for a null field.
const HIF_TOP100_META = {
  // The H.I.F as the game names it on its ranking screen.
  hif: null,
  // When the top 100 were read (ISO date, JST), e.g. "2026-12-01".
  readAt: null,
};

export default HIF_TOP100_META;
