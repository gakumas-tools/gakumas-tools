import { getTranslations } from "next-intl/server";
import gkImg from "gakumas-images";
import EntityCard, { DETAIL_WIDTH } from "@/components/OgImage/EntityCard";
import PIdolCard, {
  ICON_HEIGHT,
  PANEL_WIDTH,
} from "@/components/OgImage/PIdolCard";
import StageCard from "@/components/OgImage/StageCard";
import { routing } from "@/i18n/routing";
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
import { getReferenceStage, stageTurns } from "@/utils/stageReference";
import { formatStageNameText } from "@/utils/stages";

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

// A stage's name and kind with its criteria and turns, as its page's table
// shows them, in the page's locale.
async function stagePreview(stage, locale) {
  const [t, tStage, tType, tDex] = await Promise.all(
    ["StagePage", "StageSummary", "StageSelectModal", "Dex"].map((namespace) =>
      getTranslations({ locale, namespace }),
    ),
  );
  const { counts, total } = stageTurns(stage);
  const labels = {
    type: tType(stage.type),
    plan:
      stage.type != "idolRoad" && stage.plan
        ? tDex(`plans.${stage.plan}`)
        : null,
    turns: t("turns"),
    total: t("total"),
    vocal: t("vocal"),
    dance: t("dance"),
    visual: t("visual"),
  };
  return (
    <StageCard
      name={formatStageNameText(stage, tStage)}
      labels={labels}
      criteria={stage.criteria}
      turns={counts}
      total={total}
    />
  );
}

// /api/reference-preview?type=<skill-cards|p-items|p-drinks|p-idols|stages>
// &id=<id>[&locale=<locale>]: the link preview of a reference page, built
// from the game's own images (a stage's from its name, criteria and turns).
export async function GET(request) {
  const url = new URL(request.url);
  const type = url.searchParams.get("type");
  const id = url.searchParams.get("id");
  const locale = routing.locales.includes(url.searchParams.get("locale"))
    ? url.searchParams.get("locale")
    : routing.defaultLocale;
  let preview;
  // Only a stage's card is text in the page's language, so only it needs the
  // locale's CJK font.
  let fontLocale;
  if (type == "stages") {
    const stage = getReferenceStage(id);
    if (!stage) return new Response("Not found", { status: 404 });
    preview = await stagePreview(stage, locale);
    fontLocale = locale;
  } else if (type == "p-idols") {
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
    fonts: await loadFonts(fontLocale),
    headers: { "Cache-Control": PREVIEW_CACHE_CONTROL },
  });
}
