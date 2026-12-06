import gkImg from "gakumas-images";
import EntityCard, { DETAIL_WIDTH } from "@/components/OgImage/EntityCard";
import {
  loadFonts,
  OG_SIZE,
  PREVIEW_CACHE_CONTROL,
  renderImage,
} from "@/utils/og";
import { createPngCache, fetchAsPng } from "@/utils/pngCache";
import { SITE_URL } from "@/utils/localeUrls";
import { getReferenceEntity } from "@/utils/referenceEntities";

const cachedPng = createPngCache(200);

// /api/reference-preview?type=<skill-cards|p-items|p-drinks>&id=<id>: the
// link preview of a reference page, built from the entity's detail image.
export async function GET(request) {
  const url = new URL(request.url);
  const entity = getReferenceEntity(
    url.searchParams.get("type"),
    url.searchParams.get("id"),
  );
  if (!entity) return new Response("Not found", { status: 404 });

  const details = gkImg(entity).details;
  const fetchUrl =
    typeof details === "string"
      ? details
      : details && `${url.origin}${details.src}`;
  const src =
    fetchUrl &&
    (await cachedPng(fetchUrl, () => fetchAsPng(fetchUrl, DETAIL_WIDTH)));
  // No picture to show: send the site's card rather than an empty frame.
  if (!src) return Response.redirect(`${SITE_URL}/opengraph-image`, 302);

  return renderImage(<EntityCard src={src} />, {
    ...OG_SIZE,
    fonts: await loadFonts(),
    headers: { "Cache-Control": PREVIEW_CACHE_CONTROL },
  });
}
