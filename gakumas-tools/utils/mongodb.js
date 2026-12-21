import { MongoClient } from "mongodb";

const { MONGODB_URI, MONGODB_DB } = process.env;

if (!MONGODB_URI) {
  console.warn(
    "Please define the MONGODB_URI environment variable inside .env.local"
  );
}

if (!MONGODB_DB) {
  console.warn(
    "Please define the MONGODB_DB environment variable inside .env.local"
  );
}

const INDEXES = {
  memories: { userId: 1 },
  loadouts: { userId: 1, createdAt: -1 },
  sharedRuns: [
    { userId: 1, sourceId: 1 },
    // The stage page (listStageRuns) and the /shared page (browseListedRuns).
    { stageId: 1, listed: 1, "serverStats.median": -1 },
    // An Idol Road stage's listing for one P-idol (listStageRuns).
    { stageId: 1, listed: 1, pIdolId: 1, "serverStats.median": -1 },
    // A P-idol page's most used list (listPIdolRuns).
    { listed: 1, pIdolId: 1, createdAt: -1 },
    { listed: 1, createdAt: -1, _id: -1 },
    { listed: 1, stageId: 1, createdAt: -1, _id: -1 },
  ],
  communityTierLists: { userId: 1, type: 1 },
  // A stage page's loadouts players are sharing (listSharedLoadouts).
  shareOpens: { stageId: 1, lastAt: -1 },
  // The stage page (stageRehearsalGap).
  rehearsalComparisons: { "loadout.stageId": 1, updatedAt: -1 },
  // An event's board and an entry's rank (eventEntries.js).
  eventEntries: { eventId: 1, score: -1, scoredAt: 1 },
};

/**
 * Global is used here to maintain a cached connection across hot reloads
 * in development. This prevents connections growing exponentially
 * during API Route usage.
 */
let cached = global.mongo;

if (!cached) {
  cached = global.mongo = { conn: null, promise: null };
}

async function ensureIndexes(db) {
  try {
    await Promise.all(
      Object.entries(INDEXES).flatMap(([name, indexes]) =>
        [indexes].flat().map((keys) => db.collection(name).createIndex(keys)),
      ),
    );
  } catch (error) {
    console.warn("mongodb: could not ensure indexes:", error.message);
  }
}

async function createConnection() {
  const client = await MongoClient.connect(MONGODB_URI, {
    serverSelectionTimeoutMS: 5000,
  });
  const db = client.db(MONGODB_DB);
  await ensureIndexes(db);
  return { client, db };
}

export async function connect() {
  if (cached.conn) {
    return cached.conn;
  }

  if (!cached.promise) {
    cached.promise = createConnection().catch((error) => {
      cached.promise = null;
      throw error;
    });
  }

  cached.conn = await cached.promise;
  return cached.conn;
}
