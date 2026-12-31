"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useLocale } from "next-intl";
import { countMonthly, countUse } from "@/utils/countUse";
import { siteVisitEvents } from "@/utils/featureUse";

// Counts this browser once a month for the site, for each part of it opened
// and for each language (utils/featureUse.js siteVisitEvents). Counts only:
// no ids. Opened from a home screen, it counts that too, and an install
// counts in its week. Renders nothing.
export default function SiteVisit() {
  const pathname = usePathname();
  const locale = useLocale();
  useEffect(() => {
    siteVisitEvents(pathname, locale).forEach((event) => countMonthly(event));
    if (openedAsApp()) countMonthly("siteVisitorInstalled");
  }, [pathname, locale]);
  useEffect(() => {
    const installed = () => countUse("appInstalled");
    window.addEventListener("appinstalled", installed);
    return () => window.removeEventListener("appinstalled", installed);
  }, []);
  return null;
}

// Standalone display is how a home-screen app opens; iOS Safari says so
// with navigator.standalone instead.
function openedAsApp() {
  try {
    return (
      window.matchMedia("(display-mode: standalone)").matches ||
      window.navigator.standalone === true
    );
  } catch {
    return false;
  }
}
