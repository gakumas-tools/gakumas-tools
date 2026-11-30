import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { EventPage } from "@/components/Events";
import { listEventBoard, rescoreOnce } from "@/utils/eventEntries";
import { eventStatus, getEvent } from "@/utils/events";
import { generateMetadataForTool } from "@/utils/metadata";
import { connect } from "@/utils/mongodb";

export async function generateMetadata({ params }) {
  const { locale, id } = await params;
  return await generateMetadataForTool("events", locale, `/events/${id}`);
}

export const dynamic = "force-dynamic";

export default async function EventRoute({ params }) {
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
      event={{ ...event, status: eventStatus(event) }}
      board={board}
    />
  );
}
