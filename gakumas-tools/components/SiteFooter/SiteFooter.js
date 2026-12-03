"use client";
import { memo, useContext, useState } from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import LoadoutContext from "@/contexts/LoadoutContext";
import { usePathname } from "@/i18n/routing";
import styles from "./SiteFooter.module.scss";

const ProblemReportModal = dynamic(
  () => import("@/components/ProblemReportModal"),
  { ssr: false },
);

// At the end of every page: a way to tell us of a problem. From the
// simulator, its loadout goes with it.
function SiteFooter() {
  const t = useTranslations("NavbarMenu");
  const pathname = usePathname();
  const { loadout, loadouts } = useContext(LoadoutContext);
  const [reporting, setReporting] = useState(false);
  const context = pathname.startsWith("/simulator")
    ? { loadout, loadouts }
    : null;

  return (
    <footer className={styles.footer} data-export-hide="true">
      <button type="button" onClick={() => setReporting(true)}>
        {t("sendFeedback")}
      </button>
      {reporting && (
        <ProblemReportModal
          context={context}
          onClose={() => setReporting(false)}
        />
      )}
    </footer>
  );
}

export default memo(SiteFooter);
