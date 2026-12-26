"use client";
import { memo, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import Alert from "@/components/Alert";
import Button from "@/components/Button";
import { routing, usePathname } from "@/i18n/routing";
import { countUse } from "@/utils/countUse";
import { LANGUAGE_NAMES } from "@/utils/languages";
import { localePath } from "@/utils/localeUrls";
import { localeCookie, translationOf } from "@/utils/translatedPage";
import usePersistedState from "@/utils/usePersistedState";
import styles from "./TranslatedNotice.module.scss";

function readTranslation(locale) {
  const html = document.documentElement;
  return translationOf({
    lang: html.getAttribute("lang"),
    className: html.className,
    locale,
    locales: routing.locales,
  });
}

// For a visitor whose browser machine-translates the page into a language
// the site has: a note pointing at the same page in that language, where the
// names are the game's own. Dismissed, it stays away in this browser.
// Counted weekly with no ids (utils/featureUse.js): translated page loads,
// and the note shown, followed or dismissed.
function TranslatedNotice() {
  const t = useTranslations("TranslatedNotice");
  const locale = useLocale();
  const pathname = usePathname();
  const [translation, setTranslation] = useState(null);
  const [dismissed, setDismissed, loaded] = usePersistedState(
    "translatedNoticeDismissed",
    false,
  );

  // Translators change <html> after the page has loaded, so watch it.
  useEffect(() => {
    const read = () => {
      const next = readTranslation(locale);
      setTranslation((prev) =>
        prev?.translated === next.translated && prev?.target === next.target
          ? prev
          : next,
      );
    };
    read();
    const observer = new MutationObserver(read);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["lang", "class"],
    });
    return () => observer.disconnect();
  }, [locale]);

  const target = translation?.target;
  const shown = loaded && !dismissed && !!target;

  useEffect(() => {
    if (translation?.translated) countUse("pageTranslated");
  }, [translation]);

  useEffect(() => {
    if (shown) countUse("translatedNoticeShown");
  }, [shown]);

  if (!shown) return null;

  const language = LANGUAGE_NAMES[target];
  const open = (e) => {
    e.preventDefault();
    countUse("translatedNoticeClicked");
    // A full load, so the translator stops and the simulator reads its
    // loadout from the URL; the cookie keeps the routing from sending the
    // default locale's unprefixed path back to this one.
    document.cookie = localeCookie(target);
    const { search, hash } = window.location;
    window.location.assign(`${localePath(target, pathname)}${search}${hash}`);
  };
  const dismiss = () => {
    countUse("translatedNoticeDismissed");
    setDismissed(true);
  };

  return (
    <Alert variant="info" className={styles.notice}>
      <div className={styles.note}>
        <span>{t("translated", { language })}</span>
        <span className={styles.actions}>
          <Button
            href={pathname}
            locale={target}
            reload
            size="sm"
            onClick={open}
          >
            {t("open", { language })}
          </Button>
          <Button size="sm" style="secondary" onClick={dismiss}>
            {t("dismiss")}
          </Button>
        </span>
      </div>
    </Alert>
  );
}

export default memo(TranslatedNotice);
