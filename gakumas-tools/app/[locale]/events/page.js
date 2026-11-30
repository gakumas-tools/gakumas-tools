import { setRequestLocale } from "next-intl/server";
import { EventsList } from "@/components/Events";
import { eventStatus, listEvents } from "@/utils/events";
import { generateMetadataForTool } from "@/utils/metadata";

export async function generateMetadata({ params }) {
  const { locale } = await params;
  return await generateMetadataForTool("events", locale, "/events");
}

// Whether an event is open changes with the time, not a build.
export const dynamic = "force-dynamic";

export default async function EventsPage({ params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const now = new Date();
  const events = listEvents().map((event) => ({
    id: event.id,
    opensAt: event.opensAt,
    closesAt: event.closesAt,
    status: eventStatus(event, now),
  }));
  return <EventsList events={events} />;
}
