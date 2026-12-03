export const SYNC = false;
export const DEFAULT_NUM_RUNS = 2000;
export const MIN_BUCKET_SIZE = 1000;
export const MAX_WORKERS = 8;
export const MAX_CHUNK_SIZE = 100;
export const CHUNKS_PER_WORKER = 4;
// Plays per option when planning a P-drink's turn (planPDrinkTurns).
export const P_DRINK_PLAN_RUNS = 16;
// Most runs of one loadout a worker plays per message when scoring a batch.
export const BATCH_CHUNK_SIZE = 250;

export const WORKER_MESSAGE = {
  START: "start",
  CHUNK: "chunk",
  CHUNK_DONE: "chunkDone",
  FINISH: "finish",
  CANCEL: "cancel",
  SCORE_P_DRINKS: "scorePDrinks",
  P_DRINK_SCORES: "pDrinkScores",
  SUGGEST_PLAYS: "suggestPlays",
  PLAY_SUGGESTIONS: "playSuggestions",
  SCORE_LOADOUT: "scoreLoadout",
  LOADOUT_SCORES: "loadoutScores",
  RESULT: "result",
  ERROR: "error",
};
