import { getTranslations } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { appManifest } from "@/utils/appManifest";

// The web app manifest for one language, so a player can put the site on a
// phone's home screen and open it as an app, starting on the simulator in
// their language. Linked from every page's metadata (utils/metadata.js).
export async function GET(_request, { params }) {
  const { locale: asked } = await params;
  const locale = routing.locales.includes(asked)
    ? asked
    : routing.defaultLocale;
  const t = await getTranslations({ locale, namespace: "metadata" });
  const name = t("title");
  return new Response(JSON.stringify(appManifest(locale, name)), {
    headers: {
      "Content-Type": "application/manifest+json",
      "Cache-Control": "public, max-age=86400",
    },
  });
}
