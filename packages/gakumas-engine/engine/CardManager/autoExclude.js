// 自動除外 (TOPS): a skill card with this rule that is still in hand when the
// turn ends goes to 除外 instead of the discard pile. A card has it when its
// skill_cards.csv row has autoExclude TRUE.
//
// UNVERIFIED: the rule itself is read off the TOPS card text; how it plays is
// not yet checked against a capture. Each switch below is one thing a capture
// has to decide, and the default is only a guess until then:
// - cardRemovedTriggers: whether a card going to 除外 this way fires
//   at:cardRemoved effects. Off, as 除外 by an effect (removeCardByTarget)
//   doesn't fire them either.
// - order: when it happens at turn end. "discard" moves the card with the rest
//   of the hand, after endOfTurn effects and buff turns; "beforeEndOfTurn"
//   moves it before endOfTurn effects run, so they see it in 除外.
// - growthReachesNewKeys: whether a 自動除外 card made later (added to the
//   deck, hand or discards) starts with the growth the ones already in the
//   run carry, as growth that names every key card would.
export const AUTO_EXCLUDE = {
  cardRemovedTriggers: false,
  order: "discard",
  growthReachesNewKeys: false,
};
