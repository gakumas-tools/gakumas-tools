import { routing } from "@/i18n/routing";
import { EVENTS, EVENTS_RELEASED } from "@/utils/events";
import { alternateLanguages, localePath } from "@/utils/localeUrls";
import { examPaths } from "@/utils/examReference";
import { pIdolPaths } from "@/utils/pIdolReference";
import { referencePaths } from "@/utils/referenceEntities";
import { stagePaths } from "@/utils/stageReference";
import { supportCardPaths } from "@/utils/supportCardReference";

const PATHS = [
  "/",
  "/calculator/hajime/produce-rank",
  "/calculator/hajime/lesson",
  "/calculator/nia",
  "/calculator/hif",
  "/memory-calculator",
  "/dex",
  "/dex/new",
  "/dex/reference/skill-cards",
  "/dex/reference/p-items",
  "/dex/reference/p-drinks",
  "/dex/reference/support-cards",
  "/dex/reference/stages",
  "/dex/tier-list/skill-cards",
  "/dex/tier-list/p-items",
  "/dex/tier-list/p-drinks",
  "/dex/tier-list/p-idols",
  "/dex/tier-list/support-cards",
  "/dex/collection/p-idols",
  "/memories",
  "/simulator",
  "/rehearsal",
  "/shared",
  "/hif-top100",
  ...(EVENTS_RELEASED ? ["/events"] : []),
];

export default function sitemap() {
  return [
    ...PATHS,
    ...(EVENTS_RELEASED ? EVENTS : []).map((event) => `/events/${event.id}`),
    ...referencePaths(),
    ...pIdolPaths(),
    ...supportCardPaths(),
    ...stagePaths(),
    ...examPaths(),
  ].flatMap((path) =>
    routing.locales.map((locale) => ({
      url: localePath(locale, path, { absolute: true }),
      priority: path === "/" ? 1.0 : 0.7,
      alternates: { languages: alternateLanguages(path) },
    })),
  );
}
