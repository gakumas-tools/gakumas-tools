import { localePath } from "@/utils/localeUrls";

/** "Gakumas Tools - 学マスツール" → "学マスツール": the part after the dash,
 * which is the name in that language, or the whole title without one. */
export function shortName(title) {
  const parts = title.split(" - ");
  return parts[parts.length - 1];
}

/** The manifest for `locale`, named by its site title `name`. */
export function appManifest(locale, name) {
  const start = localePath(locale, "/simulator");
  return {
    id: start,
    name,
    short_name: shortName(name),
    lang: locale,
    start_url: start,
    scope: "/",
    display: "standalone",
    background_color: "#f2f2f5",
    theme_color: "#e8412c",
    icons: [
      { src: "/app-icons/192.png", sizes: "192x192", type: "image/png" },
      { src: "/app-icons/512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/app-icons/maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
