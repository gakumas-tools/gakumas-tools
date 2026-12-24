import { IdolConfig } from "gakumas-engine";
import { getStage } from "gakumas-loadout";
import { getTranslations } from "next-intl/server";
import gkImg from "gakumas-images";
import Preview from "@/components/Preview";
import { CARD_SIZE, previewLayout } from "@/components/Preview/Preview.styles";
import {
  boundPreviewLoadout,
  collectIcons,
  MAX_GROUPS,
} from "@/components/Preview/previewIcons";
import {
  loadFonts,
  OG_SIZE,
  PREVIEW_CACHE_CONTROL,
  PREVIEW_RETRY_CACHE_CONTROL,
  renderImage,
} from "@/utils/og";
import { routing } from "@/i18n/routing";
import { connect } from "@/utils/mongodb";
import { loadTextFonts } from "@/utils/ogTextFont";
import { getSharedRun } from "@/utils/sharedRuns";
import { formatStageNameText } from "@/utils/stages";
import { createPngCache, fetchAsPng } from "@/utils/pngCache";
import { previewLoadoutFromSearchParams } from "@/utils/previewLoadout";

const cachedPng = createPngCache(500);

// The stage and parameters only when the link names them; otherwise the
// loadout's defaults would show a stage nobody chose.
async function sharedStage(searchParams, loadout, locale) {
  const linked = searchParams.has("loadout");
  const stage =
    (linked || searchParams.has("stage")) &&
    loadout.stageId != null &&
    getStage(loadout.stageId, loadout.customStage);
  const t = stage && (await getTranslations({ locale, namespace: "StageSummary" }));
  return {
    stageName: stage ? formatStageNameText(stage, t) : null,
    params:
      linked || searchParams.has("params") ? loadout.params : null,
  };
}

// A shared run's mean as the server simulated it, read by the run's id so a
// link can't name its own score. Null when there's none or the read fails.
async function sharedRunMean(id) {
  if (!id) return { mean: null, failed: false };
  try {
    const { db } = await connect();
    const run = await getSharedRun(db, id);
    const mean = run?.stats?.mean;
    return { mean: Number.isFinite(mean) ? mean : null, failed: false };
  } catch (error) {
    console.error("preview: shared run read failed", error);
    return { mean: null, failed: true };
  }
}

export async function GET(request) {
  const url = new URL(request.url);
  const loadout = boundPreviewLoadout(
    previewLoadoutFromSearchParams(url.searchParams),
  );
  const idolConfig = new IdolConfig(loadout);
  const { pItemIds, skillCardIdGroups, customizationGroups } = loadout;

  const isEmpty = skillCardIdGroups.every((g) => g.every((c) => c == 0));
  const requested = url.searchParams.get("locale");
  const locale = routing.locales.includes(requested)
    ? requested
    : routing.defaultLocale;
  const [{ stageName, params }, run] = await Promise.all([
    sharedStage(url.searchParams, loadout, locale),
    sharedRunMean(url.searchParams.get("run")),
  ]);
  const score =
    stageName && run.mean != null
      ? {
          label: (await getTranslations({ locale, namespace: "SharedRun" }))(
            "mean",
          ),
          value: Math.round(run.mean).toLocaleString(locale),
        }
      : null;

  const costLabel = (
    await getTranslations({ locale, namespace: "MemoryCalculator" })
  )("cost");

  const layout = previewLayout(
    Math.min(skillCardIdGroups.length, MAX_GROUPS),
    isEmpty,
    !!stageName,
  );
  const iconSize = Math.ceil(CARD_SIZE * layout.scale);

  const icons = collectIcons(loadout, url.origin, {
    itemIcon: (item) => gkImg(item).icon,
    cardIcon: (card) => gkImg(card, idolConfig.idolId).icon,
  });
  const entries = await Promise.all(
    [...icons].map(async ([key, fetchUrl]) => [
      key,
      await cachedPng(`${fetchUrl}@${iconSize}`, () =>
        fetchAsPng(fetchUrl, iconSize),
      ),
    ])
  );
  const imageMap = Object.fromEntries(entries.filter(([, v]) => v));
  const anyFailed = entries.length > Object.keys(imageMap).length;
  // The bundled CJK fonts are subsets of the site's titles, so a stage name's
  // glyphs come from loadTextFonts; without them it's tried again in a minute.
  // The cost chip's label is localized too, so it joins the text fonts.
  const text = (stageName ?? "") + (score?.label ?? "") + costLabel;
  const needsText = /[^\u0000-\u024f]/.test(text);
  const [fonts, textFonts] = await Promise.all([
    loadFonts(stageName || needsText ? locale : undefined),
    stageName || needsText ? loadTextFonts(text, locale) : [],
  ]);
  const missingGlyphs = needsText && !textFonts.length;

  return renderImage(
    (
      <Preview
        itemIds={pItemIds}
        skillCardIdGroups={skillCardIdGroups}
        customizationGroups={customizationGroups}
        idolId={idolConfig.idolId}
        isEmpty={isEmpty}
        imageMap={imageMap}
        layout={layout}
        stageName={stageName}
        params={params}
        score={score}
        costLabel={costLabel}
      />
    ),
    {
      ...OG_SIZE,
      fonts: [...fonts, ...textFonts],
      headers: {
        "Cache-Control": anyFailed || missingGlyphs || run.failed
          ? PREVIEW_RETRY_CACHE_CONTROL
          : PREVIEW_CACHE_CONTROL,
      },
    }
  );
}
