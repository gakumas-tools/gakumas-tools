import { getMessages, getTranslations } from "next-intl/server";
import { Descriptions } from "gakumas-data";
import { getStage } from "gakumas-loadout";
import { SITE_URL, alternateLanguages, localePath } from "@/utils/localeUrls";
import { pIdolPath } from "@/utils/pIdolReference";
import { pIdolLabel } from "@/utils/simulationRun";
import { stagePath, stageTurns } from "@/utils/stageReference";
import { supportCardPath } from "@/utils/supportCardReference";
import { shortName } from "@/utils/appManifest";
import { formatStageNameText } from "@/utils/stages";

const SITE_NAME = "Gakumas Tools";

// The site's card (app/[locale]/opengraph-image.js). A page that sets
// openGraph loses the card it would inherit, so its link would post with no
// image: it gets this one. Metadata images also win over a segment's own
// opengraph-image file, so a page with one passes ownImage to keep it.
const SITE_IMAGE = { url: "/opengraph-image", width: 1200, height: 630 };

export async function generateDefaultMetadata(locale) {
  const t = await getTranslations({ locale, namespace: "metadata" });
  return buildMetadata({
    locale,
    title: t("title"),
    description: t("description"),
    ogDescription: t("description"),
    twitterCard: "summary",
    ownImage: true,
  });
}

export async function generateMetadataForTool(
  tool,
  locale,
  path,
  { ownImage = false, extraDescription = "", section = "" } = {},
) {
  const t_meta = await getTranslations({ locale, namespace: "metadata" });
  const t_tools = await getTranslations({ locale, namespace: "tools" });
  // Optional SEO-specific strings; fall back to the UI title/description.
  const messages = await getMessages({ locale });
  const { metaTitle, metaDescription } = messages.tools?.[tool] ?? {};
  // A page may add a line of its own (/dex/new: the newest day's names).
  const extra = extraDescription ? `${extraDescription} ` : "";
  return buildMetadata({
    locale,
    path,
    // A page under the tool (one tab of it) leads with its own name, the
    // words players search for: "サポートカード一覧 | P図鑑".
    title: `${section ? `${section} | ` : ""}${
      metaTitle ?? t_tools(`${tool}.title`)
    } - ${t_meta("title")}`,
    description:
      extra +
      (metaDescription ??
        `${t_tools(`${tool}.description`)} - ${t_meta("description")}`),
    ogDescription: extra + (metaDescription ?? t_tools(`${tool}.description`)),
    twitterCard: "summary_large_image",
    ownImage,
  });
}

// The section name for a dex tab slug: its list ("サポートカード一覧") on a
// reference list, the bare tab name on a tier list. Unknown slugs get "".
export async function dexSectionTitle(locale, slug, { list = false } = {}) {
  const t_dex = await getTranslations({ locale, namespace: "Dex" });
  if (!t_dex.has(`tabs.${slug}`)) return "";
  const category = t_dex(`tabs.${slug}`);
  return list ? t_dex("listTitle", { category }) : category;
}

export async function generateMetadataForReference(entity, slug, locale) {
  const t_meta = await getTranslations({ locale, namespace: "metadata" });
  const t_dex = await getTranslations({ locale, namespace: "Dex" });
  const t_page = await getTranslations({ locale, namespace: "EntityPage" });
  const category = t_dex(`tabs.${slug}`);
  const description =
    Descriptions.get(entity)?.replaceAll("\n", " ") ||
    t_page("metaDescription", { name: entity.name, category });
  // A locale may word the title the way players search ("…の効果" in ja).
  const titleName = t_page.has("metaTitle")
    ? t_page("metaTitle", { name: entity.name })
    : entity.name;
  return buildMetadata({
    locale,
    path: `/dex/reference/${slug}/${entity.id}`,
    title: `${titleName} | ${category} - ${t_meta("title")}`,
    description,
    ogDescription: description,
    twitterCard: "summary_large_image",
    image: {
      url: `/api/reference-preview?type=${slug}&id=${entity.id}`,
      width: 1200,
      height: 630,
    },
  });
}

// A P-idol's reference page: its card name, rarity, plan and recommended effect.
export async function generateMetadataForPIdol(pIdol, locale) {
  const t_meta = await getTranslations({ locale, namespace: "metadata" });
  const t_dex = await getTranslations({ locale, namespace: "Dex" });
  const t = await getTranslations({ locale, namespace: "PIdolPage" });
  const t_stagePage = await getTranslations({ locale, namespace: "StagePage" });
  const name = pIdolLabel(pIdol.id);
  const description = t("metaDescription", {
    name,
    rarity: pIdol.rarity,
    plan: t_dex(`plans.${pIdol.plan}`),
    effect: pIdol.recommendedEffect
      ? t_stagePage("recommendedEffect", { effect: pIdol.recommendedEffect })
      : "",
  });
  // As for cards: ja titles say "…の性能", the word players search with.
  const titleName = t.has("metaTitle") ? t("metaTitle", { name }) : name;
  return buildMetadata({
    locale,
    path: pIdolPath(pIdol.id),
    title: `${titleName} | ${t("category")} - ${t_meta("title")}`,
    description,
    ogDescription: description,
    twitterCard: "summary_large_image",
    image: {
      url: `/api/reference-preview?type=p-idols&id=${pIdol.id}`,
      width: 1200,
      height: 630,
    },
  });
}

// A stage's reference page: its kind, criteria and turns in the description.
export async function generateMetadataForStage(stage, locale) {
  const t_meta = await getTranslations({ locale, namespace: "metadata" });
  const t_dex = await getTranslations({ locale, namespace: "Dex" });
  const t_stage = await getTranslations({ locale, namespace: "StageSummary" });
  const t_type = await getTranslations({ locale, namespace: "StageSelectModal" });
  const t = await getTranslations({ locale, namespace: "StagePage" });
  const name = formatStageNameText(stage, t_stage);
  const pct = (k) => Math.round((Number(stage.criteria?.[k]) || 0) * 100);
  const turns = stageTurns(stage);
  const description = t("metaDescription", {
    name,
    type: t_type(stage.type),
    vocal: pct("vocal"),
    dance: pct("dance"),
    visual: pct("visual"),
    turns: turns.total,
  });
  return buildMetadata({
    locale,
    path: stagePath(stage.id),
    title: `${name} | ${t_dex("tabs.stages")} - ${t_meta("title")}`,
    description,
    ogDescription: description,
    twitterCard: "summary_large_image",
    image: {
      url: `/api/reference-preview?type=stages&id=${stage.id}&locale=${locale}`,
      width: 1200,
      height: 630,
    },
  });
}

// A support card's reference page: rarity, type and plan in the description.
export async function generateMetadataForSupportCard(card, locale) {
  const t_meta = await getTranslations({ locale, namespace: "metadata" });
  const t_dex = await getTranslations({ locale, namespace: "Dex" });
  const t = await getTranslations({ locale, namespace: "SupportCardPage" });
  const description = t("metaDescription", {
    name: card.name,
    rarity: card.rarity,
    type: t(`types.${card.type}`),
    plan: t_dex(`plans.${card.plan}`),
  });
  const titleName = t.has("metaTitle")
    ? t("metaTitle", { name: card.name })
    : card.name;
  return buildMetadata({
    locale,
    path: supportCardPath(card.id),
    title: `${titleName} | ${t_dex("tabs.support-cards")} - ${t_meta("title")}`,
    description,
    ogDescription: description,
    twitterCard: "summary",
  });
}

// A produce exam's reference page: its turns in the description.
export async function generateMetadataForExam(exam, locale) {
  const t_meta = await getTranslations({ locale, namespace: "metadata" });
  const t_dex = await getTranslations({ locale, namespace: "Dex" });
  const t_type = await getTranslations({ locale, namespace: "StageSelectModal" });
  const t = await getTranslations({ locale, namespace: "StagePage" });
  const { counts, total } = stageTurns(exam);
  const description = t("examMetaDescription", {
    name: exam.name,
    type: t_type("produceExam"),
    vocal: counts[0],
    dance: counts[1],
    visual: counts[2],
    turns: total,
  });
  return buildMetadata({
    locale,
    path: stagePath(exam.id),
    title: `${exam.name} | ${t_dex("tabs.stages")} - ${t_meta("title")}`,
    description,
    ogDescription: description,
    twitterCard: "summary",
  });
}

export async function generateMetadataForSharedRun(run, locale) {
  const t_meta = await getTranslations({ locale, namespace: "metadata" });
  const t = await getTranslations({ locale, namespace: "SharedRun" });
  const t_stage = await getTranslations({ locale, namespace: "StageSummary" });
  // Where the link is posted, its card says what was run, where, and by whom.
  const stage = run.stageId != null && getStage(run.stageId, run.customStage);
  const stageName = stage ? formatStageNameText(stage, t_stage) : null;
  const what = [run.name || t("untitled"), stageName].filter(Boolean);
  const title = `${what.join(" | ")} - ${t_meta("title")}`;
  const scores = Number.isFinite(run.stats?.mean)
    ? t("metaDescription", {
        mean: Math.round(run.stats.mean).toLocaleString(locale),
        median: Math.round(run.stats.median).toLocaleString(locale),
      })
    : t("metaDescriptionNoScores");
  const description = run.sharedBy
    ? `${t("sharedBy", { name: run.sharedBy })} · ${scores}`
    : scores;
  return buildMetadata({
    locale,
    path: `/s/${run.id}`,
    title,
    description,
    ogDescription: description,
    twitterCard: "summary_large_image",
  });
}

// One stage's board of listed runs (/shared?stage=<id>): where the link is
// posted, its card names the stage and how many runs players shared there.
export async function generateMetadataForSharedStage(stage, count, locale) {
  const t_meta = await getTranslations({ locale, namespace: "metadata" });
  const t_tools = await getTranslations({ locale, namespace: "tools" });
  const t_stage = await getTranslations({ locale, namespace: "StageSummary" });
  const t = await getTranslations({ locale, namespace: "SharedRunsBrowse" });
  const name = formatStageNameText(stage, t_stage);
  const description = t("metaStage", { count, name });
  return buildMetadata({
    locale,
    path: `/shared?stage=${stage.id}`,
    title: `${name} | ${t_tools("sharedRuns.title")} - ${t_meta("title")}`,
    description,
    ogDescription: description,
    twitterCard: "summary_large_image",
  });
}

// A season's board of contest stages (/shared?season=<n>); count is the runs
// on it, one per account per stage.
export async function generateMetadataForSharedSeason(season, count, locale) {
  const t_meta = await getTranslations({ locale, namespace: "metadata" });
  const t_tools = await getTranslations({ locale, namespace: "tools" });
  const t = await getTranslations({ locale, namespace: "SharedRunsBrowse" });
  const name = t("seasonOption", { season });
  const description = t("metaSeason", { count, season });
  return buildMetadata({
    locale,
    path: `/shared?season=${season}`,
    title: `${name} | ${t_tools("sharedRuns.title")} - ${t_meta("title")}`,
    description,
    ogDescription: description,
    twitterCard: "summary_large_image",
  });
}

function buildMetadata({
  locale,
  path,
  title,
  description,
  ogDescription,
  twitterCard,
  ownImage = false,
  image = SITE_IMAGE,
}) {
  // Only emit canonical/hreflang/og:url when the page's path is known.
  const url =
    path != null ? localePath(locale, path, { absolute: true }) : undefined;
  return {
    metadataBase: new URL(SITE_URL),
    title,
    description,
    manifest: `/api/manifest/${locale}`,
    appleWebApp: { capable: true, title: shortName(title) },
    ...(url && {
      alternates: {
        canonical: url,
        languages: alternateLanguages(path),
      },
    }),
    openGraph: {
      title,
      description: ogDescription,
      ...(url && { url }),
      siteName: SITE_NAME,
      locale,
      type: "website",
      ...(!ownImage && { images: [image] }),
    },
    twitter: {
      card: twitterCard,
      title,
      description: ogDescription,
    },
  };
}
