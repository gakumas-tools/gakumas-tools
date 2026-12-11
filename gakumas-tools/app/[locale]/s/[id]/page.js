import { cache } from "react";
import { getServerSession } from "next-auth/next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import {
  loadoutsToSearchParams,
  loadoutToSearchParams,
} from "gakumas-loadout";
import SharedRun from "@/components/SharedRun";
import { authOptions } from "@/utils/auth";
import { generateMetadataForSharedRun } from "@/utils/metadata";
import { connect } from "@/utils/mongodb";
import { OG_SIZE } from "@/utils/og";
import { recordShareOpen } from "@/utils/recordShareOpen";
import { getSharedRun, ownsSharedRun } from "@/utils/sharedRuns";

// One read per request, shared by the metadata and the page.
const findRun = cache(async (id) => {
  const { db } = await connect();
  return getSharedRun(db, id);
});

async function openedByOwner(id) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return false;
    const { db } = await connect();
    return await ownsSharedRun(db, id, session.user.id);
  } catch {
    return false;
  }
}

// The run's id lets the image show the score the server simulated for it.
function previewQuery(run, locale) {
  const searchParams = run.linkLoadouts?.length
    ? loadoutsToSearchParams(run.linkLoadouts)
    : loadoutToSearchParams(run);
  searchParams.set("run", run.id);
  searchParams.set("locale", locale);
  return searchParams.toString();
}

export async function generateMetadata({ params }) {
  const { locale, id } = await params;
  const run = await findRun(id);
  if (!run) return {};
  const metadata = await generateMetadataForSharedRun(run, locale);
  metadata.openGraph.images = [
    { url: `/api/preview?${previewQuery(run, locale)}`, ...OG_SIZE },
  ];
  return metadata;
}

export default async function SharedRunPage({ params }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const run = await findRun(id);
  if (!run) notFound();
  // The owner opening their own link isn't someone else using it.
  const ownRun = await openedByOwner(id);
  if (!ownRun) {
    await recordShareOpen("sharedRun", new URLSearchParams({ id }));
  }

  return (
    <SharedRun
      run={{ ...run, createdAt: run.createdAt?.toISOString?.() ?? null }}
      ownRun={ownRun}
    />
  );
}
