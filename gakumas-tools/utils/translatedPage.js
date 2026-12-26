// A browser's page translator (Chrome's, and others like it) marks the page it
// translates: Chrome puts translated-ltr (or -rtl) on <html>, and translators
// set <html lang> to the language they translate into. The site sets lang to
// the page's own locale, so a lang that differs from it, or Chrome's class,
// means a machine is translating the page.

const TRANSLATED_CLASS = /(^|\s)translated-(ltr|rtl)(\s|$)/;

/** The site's locale for a language tag ("ja-JP" → "ja", "zh-CN" →
 * "zh-Hans"), or null when the site has no page in that language. Chinese
 * written in traditional characters (zh-Hant, zh-TW, zh-HK, zh-MO) has none:
 * the site's Chinese is simplified. */
export function siteLocaleOf(tag, locales) {
  const parts = String(tag || "")
    .trim()
    .replace(/_/g, "-")
    .toLowerCase()
    .split("-")
    .filter(Boolean);
  if (!parts.length) return null;
  const [language, ...rest] = parts;
  if (language === "zh") {
    if (rest.includes("hant")) return null;
    if (!rest.includes("hans") && rest.some((p) => ["tw", "hk", "mo"].includes(p)))
      return null;
    return locales.includes("zh-Hans") ? "zh-Hans" : null;
  }
  return locales.find((locale) => locale.toLowerCase() === language) || null;
}

/** Whether the page in `locale` is being machine-translated, given its
 * <html> lang and class, and the locale to point the visitor at instead:
 * the language it's being translated into, when the site has a page in it
 * other than this one (else null). */
export function translationOf({ lang, className, locale, locales }) {
  const marked = TRANSLATED_CLASS.test(String(className || ""));
  const ownLang = String(lang || "").toLowerCase() === locale.toLowerCase();
  const translated = marked || (!!lang && !ownLang);
  if (!translated) return { translated: false, target: null };
  const target = ownLang ? null : siteLocaleOf(lang, locales);
  return { translated: true, target: target === locale ? null : target };
}

/** The cookie that tells the site's routing which locale a visitor chose, as
 * next-intl's own links write it, so a full page load of the default
 * locale's unprefixed path isn't sent back to the locale they came from. */
export function localeCookie(locale) {
  return `NEXT_LOCALE=${locale};sameSite=lax;path=/;`;
}
