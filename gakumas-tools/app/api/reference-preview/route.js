import gkImg from "gakumas-images";
import EntityCard, { DETAIL_WIDTH } from "@/components/OgImage/EntityCard";
import PIdolCard, {
  ICON_HEIGHT,
  PANEL_WIDTH,
} from "@/components/OgImage/PIdolCard";
import {
  loadFonts,
  OG_SIZE,
  PREVIEW_CACHE_CONTROL,
  renderImage,
} from "@/utils/og";
import { createPngCache, fetchAsPng } from "@/utils/pngCache";
import { SITE_URL } from "@/utils/localeUrls";
import { getReferencePIdol, pIdolEntities } from "@/utils/pIdolReference";
import { getReferenceEntity } from "@/utils/referenceEntities";

const cachedPng = createPngCache(200);

// An image from gakumas-images (a CDN URL, or a bundled asset served by this
// app) as a PNG data URL no larger than size, or null.
async function png(image, origin, size) {
  const fetchUrl =
    typeof image === "string" ? image : image && `${origin}${image.src}`;
  if (!fetchUrl) return null;
  return cachedPng(`${fetchUrl}@${size}`, () => fetchAsPng(fetchUrl, size));
}

// A P-idol's picture and the detail panels of its own skill card and P-item
// (base forms).
async function pIdolPreview(pIdol, origin) {
  const { skillCards, pItems } = pIdolEntities(pIdol.id);
  const own = [skillCards[0], pItems[0]].filter(Boolean);
  const [icon, ...panels] = await Promise.all([
    png(gkImg(pIdol).icon, origin, ICON_HEIGHT),
    ...own.map((e) => png(gkImg(e, pIdol.idolId).details, origin, PANEL_WIDTH)),
  ]);
  const shown = panels.filter(Boolean);
  return shown.length ? <PIdolCard icon={icon} panels={shown} /> : null;
}

async function entityPreview(entity, origin) {
  const src = await png(gkImg(entity).details, origin, DETAIL_WIDTH);
  return src ? <EntityCard src={src} /> : null;
}

// /api/reference-preview?type=<skill-cards|p-items|p-drinks|p-idols>&id=<id>:
// the link preview of a reference page, built from the game's own images.
export async function GET(request) {
  const url = new URL(request.url);
  const type = url.searchParams.get("type");
  const id = url.searchParams.get("id");
  let preview;
  if (type == "p-idols") {
    const pIdol = getReferencePIdol(id);
    if (!pIdol) return new Response("Not found", { status: 404 });
    preview = await pIdolPreview(pIdol, url.origin);
  } else {
    const entity = getReferenceEntity(type, id);
    if (!entity) return new Response("Not found", { status: 404 });
    preview = await entityPreview(entity, url.origin);
  }
  // No picture to show: send the site's card rather than an empty frame.
  if (!preview) return Response.redirect(`${SITE_URL}/opengraph-image`, 302);

  return renderImage(preview, {
    ...OG_SIZE,
    fonts: await loadFonts(),
    headers: { "Cache-Control": PREVIEW_CACHE_CONTROL },
  });
}
