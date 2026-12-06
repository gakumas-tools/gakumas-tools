// Manual play's Undo. A play runs on one seed and keeps every answer the
// player gave to its prompts, in order (card choices, selections, and setting
// the hand or values to the game's). Undo plays it again from the start on
// the same seed and gives back every answer but the last without asking, so
// the draws come out the same and the play stops at the prompt before.

/**
 * A manual play's input callback that first answers with `replay`, in order,
 * then asks `inputCallback`. Every answer it gives, replayed or asked, is
 * pushed to `answers`.
 */
export function replayingCallback(inputCallback, replay, answers) {
  let cursor = 0;
  return async function answer(decision) {
    const value =
      cursor < replay.length
        ? replay[cursor++]
        : await inputCallback(decision);
    answers.push(value);
    return value;
  };
}

/** A random seed for a new manual play. */
export function newManualSeed() {
  return Math.floor(Math.random() * 2 ** 32);
}
