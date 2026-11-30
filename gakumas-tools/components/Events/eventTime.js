// Event times are shown in JST, the game's time, whatever the reader's zone.
export function formatEventTime(iso, locale) {
  const text = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Tokyo",
  }).format(new Date(iso));
  return `${text} JST`;
}
