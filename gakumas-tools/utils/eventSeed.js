import { createHmac } from "node:crypto";

// The seed an event is played on. events.js is public, so its `seed` alone
// would let anyone search the draws offline; the seed played is that one
// mixed with the site's own secret, here on the server only, where entries
// are replayed and manual play is stepped (eventSteps.js). Before the event
// opens, practice runs on another seed, so the week's draws stay unseen
// until it starts. Changing NEXTAUTH_SECRET would change every seed, so
// open events' entries would stop replaying (rescoreEntries says so).

const SEED_RANGE = 2 ** 48;

/** The seed `event` is played on ("event"), or practised on ("practice"). */
export function eventSeed(event, use = "event") {
  const digest = createHmac("sha256", process.env.NEXTAUTH_SECRET || "")
    .update(`event-seed:${use}:${event.id}:${event.seed}`)
    .digest();
  return digest.readUIntBE(0, 6) % SEED_RANGE;
}
