// Dates new rows for the "What's new" page (json/additions.json): one entry
// per JST day, newest first, naming the ids first added that day.

// Each list in an entry and the csv its ids come from.
export const ADDITION_FILES = {
  skillCards: "skill_cards.csv",
  pItems: "p_items.csv",
  pIdols: "p_idols.csv",
  stages: "stages.csv",
};

// Today's date in JST, as the entries are dated.
export function jstDate(now = new Date()) {
  return new Date(now.getTime() + 9 * 3600e3).toISOString().slice(0, 10);
}

// Every base row (not an upgraded card or P-item) whose id no entry lists
// yet goes under `date`: into that day's entry if it's the newest, else a
// new one in front. Entries already there are left as they are.
// Rows not out in the game yet wait for their own release day: a stage
// marked preview, and any id in `skip` (the preview and hidden ids).
// rows: { skillCards: [{ id, upgraded }], ... } as parseCsvRecords reads them.
// skip: { skillCards: Set of ids, ... }, each optional.
export function dateAdditions(days, rows, date, skip = {}) {
  const added = {};
  for (const key of Object.keys(ADDITION_FILES)) {
    const listed = new Set(days.flatMap((day) => day[key] || []));
    const skipped = skip[key] || new Set();
    added[key] = (rows[key] || [])
      .filter(
        (row) =>
          !row.upgraded &&
          !row.preview &&
          !listed.has(row.id) &&
          !skipped.has(row.id),
      )
      .map((row) => row.id);
  }
  if (!Object.values(added).some((ids) => ids.length)) {
    return { days, added: null };
  }
  const same = days[0]?.date == date;
  if (!same && days[0] && days[0].date > date) {
    throw new Error(`${date} is before the newest entry, ${days[0].date}`);
  }
  const entry = { date };
  for (const key of Object.keys(ADDITION_FILES)) {
    entry[key] = [...((same && days[0][key]) || []), ...added[key]];
  }
  return { days: [entry, ...days.slice(same ? 1 : 0)], added };
}

// One entry a line, as the file is kept, so a release's diff is one line.
export function formatAdditions(days) {
  return `[\n${days.map((day) => JSON.stringify(day)).join(",\n")}\n]\n`;
}
