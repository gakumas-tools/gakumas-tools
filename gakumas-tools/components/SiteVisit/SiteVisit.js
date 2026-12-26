"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useLocale } from "next-intl";
import { countMonthly } from "@/utils/countUse";
import { siteVisitEvents } from "@/utils/featureUse";

// Counts this browser once a month for the site, for each part of it opened
// and for each language (utils/featureUse.js siteVisitEvents). Counts only:
// no ids. Renders nothing.
export default function SiteVisit() {
  const pathname = usePathname();
  const locale = useLocale();
  useEffect(() => {
    siteVisitEvents(pathname, locale).forEach((event) => countMonthly(event));
  }, [pathname, locale]);
  return null;
}
