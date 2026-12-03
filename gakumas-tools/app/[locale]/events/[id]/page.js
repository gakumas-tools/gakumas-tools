import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { EventPage } from "@/components/Events";
import { listEventBoard, rescoreOnce } from "@/utils/eventEntries";
import { EVENTS_RELEASED, eventStatus, getEvent } from "@/utils/events";
import { generateMetadataForTool } from "@/utils/metadata";
import { connect } from "@/utils/mongodb";

export async function generateMetadata({ params }) {
  if (!EVENTS_RELEASED) notFound();
  const { locale, id } = await params;
  return await generateMetadataForTool("events", locale, `/events/${id}`);
}

export const dynamic = "force-dynamic";

// The page shows the event, not its seed: manual play is stepped on the
// server (api/events/[id]/step).
function withoutSeed({ seed, ...event }) {
  return event;
}

export default async function EventRoute({ params }) {
  if (!EVENTS_RELEASED) notFound();
  const { locale, id } = await params;
  setRequestLocale(locale);
  const event = getEvent(id);
  if (!event) notFound();

  const { db } = await connect();
  await rescoreOnce(db, event);
  const board = (await listEventBoard(db, event.id)).map((row) => ({
    ...row,
    scoredAt: row.scoredAt?.toISOString?.() ?? null,
  }));
  return (
    <EventPage
      event={{ ...withoutSeed(event), status: eventStatus(event) }}
      board={board}
    />
  );
}
