import { setRequestLocale } from "next-intl/server";
import { Idols } from "gakumas-data";
import HifTop100 from "@/components/HifTop100";
import { HIF_TOP100_BY_IDOL, HIF_TOP100_META } from "@/data/hifTop100";
import { resolveHifTop100 } from "@/utils/hifTop100";
import { generateMetadataForTool } from "@/utils/metadata";

export async function generateMetadata({ params }) {
  const { locale } = await params;

  return await generateMetadataForTool("hifTop100", locale, "/hif-top100");
}

const BY_IDOL = Object.fromEntries(
  Object.entries(HIF_TOP100_BY_IDOL).map(([idolId, { records, players, readAt, sample }]) => [
    idolId,
    { sample: !!sample, players, readAt, groups: resolveHifTop100(records, players) },
  ]),
);

// /hif-top100?idol=<idolId> opens on that idol if it has data; otherwise
// the first idol with data. Only idols with data are listed (香名江 had no
// IDOL FESTIVAL entries in the ranking).
export default async function HifTop100Page({ params, searchParams }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const query = await searchParams;
  const asked = Number(query.idol);
  const initialIdolId = BY_IDOL[asked]
    ? asked
    : Number(Object.keys(BY_IDOL)[0] ?? Idols.getAll()[0].id);

  return (
    <HifTop100
      byIdol={BY_IDOL}
      meta={HIF_TOP100_META}
      initialIdolId={initialIdolId}
    />
  );
}
