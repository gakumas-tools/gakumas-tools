import { Customizations, SkillCards } from "gakumas-data";
import { CARD_PILES, COST_FIELDS, S } from "../../constants";
import EngineComponent from "../EngineComponent";
import {
  cardIdOf,
  getBaseId,
  getRand,
  hasCardId,
  shallowCopy,
  shuffle,
  skillCardLogEntity,
  skillCardOf,
} from "../../utils";
import { getTargetRuleCards } from "./targeting";
import { normalizeEffect } from "../../normalizeEffect";
import { AUTO_EXCLUDE } from "./autoExclude";

// Debuffs that block every card with one effect (好調効果のスキルカード使用不可
// and the like). UNVERIFIED: which effect each one blocks is not yet checked
// against a capture.
const NO_EFFECT_CARD_DEBUFFS = [
  { field: S.noGoodConditionTurnsTurns, effect: "goodConditionTurns" },
  { field: S.noConcentrationTurns, effect: "concentration" },
  { field: S.noGoodImpressionTurnsTurns, effect: "goodImpressionTurns" },
  { field: S.noMotivationTurns, effect: "motivation" },
  { field: S.noStrengthTurns, effect: "strength" },
  { field: S.noFullPowerChargeTurns, effect: "fullPowerCharge" },
];

const PATCHABLE_FIELDS = [
  "phase",
  "filter",
  "conditions",
  "targets",
  "actions",
  "effects",
  "limit",
  "ttl",
  "delay",
  "group",
];

function mergePatch(original, delta) {
  const merged = { ...original };
  for (const field of PATCHABLE_FIELDS) {
    if (delta[field] !== undefined) {
      merged[field] = delta[field];
    }
  }
  return merged;
}

// Extract the "effect name" for a single action — what a cardEffects
// membership check (e.g. `if:cardHasEffect(X)`) would match against.
function actionEffectName(action) {
  if (!action) return null;
  if (action.type === "assignment") return action.lhs;
  if (action.type === "call") {
    if (action.name === "setStance" && action.args.length > 0) {
      const arg = action.args[0];
      return arg.type === "identifier"
        ? arg.name.replace(/\d/g, "")
        : String(arg.value).replace(/\d/g, "");
    }
    return action.name;
  }
  if (action.type === "identifier") return action.name;
  return null;
}

// In-game, only reducing a resource doesn't make the card an effect card of
// that resource: 届いて！ (元気を0にする) isn't a 元気効果 card for 私を超えて.
function isReduction(action) {
  if (action?.type !== "assignment") return false;
  if (action.op === "-=" || action.op === "/=") return true;
  return action.op === "=" && action.rhs?.value === 0;
}

function collectActionNames(lines, nestedKey, skipReductions) {
  const names = new Set();
  const walk = (entries) => {
    for (const entry of entries || []) {
      for (const action of entry.actions || []) {
        if (skipReductions && isReduction(action)) continue;
        const name = actionEffectName(action);
        if (name) names.add(name);
        // のんびり is a 温存 state in game: a card that changes to のんびり is a
        // 温存効果 card (休憩中のおやつ acts after のんびり屋さん).
        if (name === "leisure") names.add("preservation");
        // 好印象強化 is a 好印象効果 in game: びしっとキメ顔+ (好印象強化 only)
        // raises 鮮やかに咲く花+'s count (好印象追加発動 2 → 3).
        if (name === "setGoodImpressionTurnsEffectBuff") names.add("goodImpressionTurns");
      }
      if (entry[nestedKey]) walk(entry[nestedKey]);
    }
  };
  walk(lines);
  return names;
}

// Everything derived from a card's static data, keyed by (id, level, c11n).
// cardMap entries are replaced (never mutated) on growth/upgrade, and c11n
// objects come straight from the loadout config, so both are stable keys.
const plainCardProfiles = new Map();
const customizedCardProfiles = new WeakMap();

function getCardProfile({ id, level, c11n }) {
  // A ++ card shares its + card's id, so it gets a key of its own.
  const key = level == 2 ? `${id}++` : id;
  let byId = plainCardProfiles;
  if (c11n) {
    byId = customizedCardProfiles.get(c11n);
    if (!byId) {
      byId = new Map();
      customizedCardProfiles.set(c11n, byId);
    }
  }
  let profile = byId.get(key);
  if (!profile) {
    profile = {
      lines: {},
      conditions: null,
      costActions: null,
      effectNames: null,
      costNames: null,
      forceInitialHand: null,
      c11nNoLimit: null,
    };
    byId.set(key, profile);
  }
  return profile;
}

export default class CardManager extends EngineComponent {
  constructor(engine) {
    super(engine);

    // Last cardMap entry seen at each card index, and its profile.
    this.profiledEntries = [];
    this.profiles = [];

    this.variableResolvers = {
      cardHasEffect: (state, effectName) =>
        this.getCardEffects(state, state[S.usedCard]).has(effectName),
      cardHasCost: (state, costName) =>
        this.getCardCosts(state, state[S.usedCard]).has(costName),
      cardSourceType: (state) =>
        this.getCardSourceType(state, state[S.usedCard]),
      cardRarity: (state) => this.getCardRarity(state, state[S.usedCard]),
      usedCardId: (state) =>
        state[S.usedCard] != null &&
        cardIdOf(state[S.cardMap][state[S.usedCard]]),
      usedCardBaseId: (state) =>
        state[S.usedCard] != null && state[S.cardMap][state[S.usedCard]].baseId,
      lastUsedCardType: (state) =>
        state[S.lastUsedCard] != null &&
        skillCardOf(state[S.cardMap][state[S.lastUsedCard]]).type,
      movedCardId: (state) =>
        state[S.movedCard] != null &&
        cardIdOf(state[S.cardMap][state[S.movedCard]]),
      movedCardBaseId: (state) =>
        state[S.movedCard] != null &&
        state[S.cardMap][state[S.movedCard]].baseId,
      countCards: (state, targetRule) =>
        this.getTargetRuleCards(state, targetRule, null).size,
    };

    this.specialActions = {
      drawCard: (state, num) => {
        const n = num == null ? 1 : parseInt(num, 10);
        for (let i = 0; i < n; i++) this.drawCard(state);
      },
      upgradeHand: (state) => this.upgradeHand(state),
      exchangeHand: (state) => this.exchangeHand(state),
      upgradeRandomCardInHand: (state) => this.upgradeRandomCardInHand(state),
      addRandomUpgradedCardToHand: (state) =>
        this.addRandomUpgradedCardToHand(state),
      addRandomUpgradedSSRCardToHand: (state) =>
        this.addRandomUpgradedCardToHand(state, ["SSR"]),
      addRandomBasicCardToDeckAtRandom: (state, num) =>
        this.addRandomBasicCardToDeckAtRandom(state, parseInt(num, 10)),
      addCardToTopOfDeck: (state, cardId) =>
        this.addCardToTopOfDeck(state, cardId),
      addCardToDeck: (state, cardId) => this.addCardToDeck(state, cardId),
      addCardToHand: (state, cardId) => this.addCardToHand(state, cardId),
      addCardToDiscarded: (state, cardId) =>
        this.addCardToDiscarded(state, cardId),
      moveCardToTopOfDeck: (state, cardId, exact) =>
        this.moveCardToTopOfDeck(state, cardId, parseInt(exact, 10)),
      moveCardToHand: (state, cardId, exact) =>
        this.moveCardToHand(state, cardId, parseInt(exact, 10)),
      moveCardToHandFromDeckOrDiscards: (state, cardId, exact) =>
        this.moveCardToHandFromDeckOrDiscards(
          state,
          cardId,
          parseInt(exact, 10),
        ),
      moveSelectedToHand: (state, targetRule, num = 1) =>
        this.moveSelectedToHandByTarget(state, targetRule, parseInt(num, 10)),
      holdCard: (state, cardBaseId) =>
        this.holdCard(state, parseInt(cardBaseId, 10)),
      holdThisCard: (state) => this.holdThisCard(state),
      holdSelected: (state, targetRule, num = 1) =>
        this.holdSelectedByTarget(state, targetRule, parseInt(num, 10)),
      holdSelectedUpto: (state, targetRule, num = 1) =>
        this.holdSelectedByTarget(state, targetRule, parseInt(num, 10), true),
      moveHeldCardsToHand: (state) => this.moveHeldCardsToHand(state),
      useRandomCardFree: (state, targetRule) =>
        this.useRandomCardFree(state, targetRule),
      useAllCardsFree: (state, targetRule) =>
        this.useAllCardsFree(state, targetRule),
      useSelectedCardFree: (state, targetRule, num = 1) =>
        this.useSelectedCardFree(state, targetRule, parseInt(num, 10)),
      // Standardized target-rule card-manipulation actions.
      // Naming: moveRandom* / moveSelected* / moveAll* indicates picking mode.
      moveRandomToHand: (state, targetRule, num = 1) =>
        this.moveToHandByTarget(state, targetRule, parseInt(num, 10)),
      moveSelectedToHand: (state, targetRule, num = 1) =>
        this.moveSelectedToHandByTarget(state, targetRule, parseInt(num, 10)),
      moveAllToHand: (state, targetRule) =>
        this.moveAllToHandByTarget(state, targetRule),
      moveRandomToTopOfDeck: (state, targetRule, num = 1) =>
        this.moveToTopOfDeckByTarget(state, targetRule, parseInt(num, 10)),
      moveSelectedToTopOfDeck: (state, targetRule, num = 1) =>
        this.moveSelectedToTopOfDeckByTarget(
          state,
          targetRule,
          parseInt(num, 10),
        ),
      moveAllToTopOfDeck: (state, targetRule) =>
        this.moveAllToTopOfDeckByTarget(state, targetRule),
      moveAllToBottomOfDeck: (state, targetRule) =>
        this.moveAllToBottomOfDeckByTarget(state, targetRule),
      moveAllToDeck: (state, targetRule) =>
        this.moveToDeckByTarget(state, targetRule),
      holdRandom: (state, targetRule, num = 1) =>
        this.holdRandomByTarget(state, targetRule, parseInt(num, 10)),
      holdAll: (state, targetRule) => this.holdAllByTarget(state, targetRule),
      holdThis: (state) => this.holdThisCard(state),
      useRandomFree: (state, targetRule) =>
        this.useRandomCardFree(state, targetRule),
      useSelected: (state, targetRule, num = 1) =>
        this.useSelectedCard(state, targetRule, parseInt(num, 10)),
      useSelectedFree: (state, targetRule, num = 1) =>
        this.useSelectedCardFree(state, targetRule, parseInt(num, 10)),
      useAllFree: (state, targetRule) =>
        this.useAllCardsFree(state, targetRule),
      removeRandom: (state, targetRule) =>
        this.removeCardByTarget(state, targetRule),
      removeAll: (state, targetRule) =>
        this.removeAllCardsByTarget(state, targetRule),
      copySelectedToBottomOfDeck: (state, targetRule, num = 1) =>
        this.copySelectedToBottomOfDeckByTarget(
          state,
          targetRule,
          parseInt(num, 10),
        ),
      copySelectedToBottomOfDeckUpto: (state, targetRule, num = 1) =>
        this.copySelectedToBottomOfDeckByTarget(
          state,
          targetRule,
          parseInt(num, 10),
          true,
        ),

      // Legacy action aliases (keep for backward-compat during migration).
      moveToHand: (state, targetRule, num = 1) =>
        this.moveToHandByTarget(state, targetRule, parseInt(num, 10)),
      moveToTopOfDeck: (state, targetRule, num = 1) =>
        this.moveToTopOfDeckByTarget(state, targetRule, num),
      moveToDeck: (state, targetRule) =>
        this.moveToDeckByTarget(state, targetRule),
    };
  }

  // Targeting delegation
  getTargetRuleCards(state, targetRule, source) {
    return getTargetRuleCards(
      state,
      targetRule,
      source,
      (s, k) => this.getCardEffects(s, k),
      (s, k) => this.getCardCosts(s, k),
      (s, k) => this.getCardRarity(s, k),
      (s, k, n, o) => this.selectCardsToGrow(s, k, n, o),
    );
  }

  findCardPile(state, card) {
    for (let i = 0; i < CARD_PILES.length; i++) {
      if (state[CARD_PILES[i]].includes(card)) {
        return CARD_PILES[i];
      }
    }
    return null;
  }

  selectCardsToGrow(state, cards, num = 1, optional = false) {
    if (state[S.nullifySelect]) return new Set();
    if (!optional && cards.length <= num) return cards;
    const candidates = [...cards];
    const selectedIndices = this.engine.strategy.pickCardsToGrow(state, candidates, num, optional);
    return new Set(selectedIndices.map((i) => candidates[i]));
  }

  // State initialization

  initializeState(state) {
    // Entries are never mutated, so every run can start from one template.
    this.initialCardMap ??= this.buildInitialCardMap(state);
    state[S.cardMap] = this.initialCardMap.slice();

    this.changeIdol(state);

    state[S.heldCards] = [];
    state[S.cardsUsed] = 0;
    state[S.activeCardsUsed] = 0;
    state[S.usedCard] = null;
    state[S.lastUsedCard] = null;
    state[S.movedCard] = null;
  }

  buildInitialCardMap(state) {
    const config = this.getConfig(state);

    let configs = [config];
    if (config.stage.type === "linkContest") {
      configs = this.engine.linkConfigs || [];
    }

    const cardMaps = [];
    for (let c = 0; c < configs.length; c++) {
      const cards = configs[c].idol.cards.concat(
        configs[c].defaultCardIds.map((id) => ({ id })),
      );
      const cardMap = cards.map(({ id, level, customizations }) => {
        const card = {
          id,
          baseId: getBaseId(SkillCards.getAtLevel(id, level)),
        };
        // A ++ card in the loadout: only an in-game replay supplies one.
        if (level == 2) card.level = 2;
        if (customizations && Object.keys(customizations).length) {
          card.c11n = customizations;
        }
        return card;
      });
      cardMaps.push(cardMap);
    }

    return cardMaps.flat();
  }

  changeIdol(state) {
    const config = this.getConfig(state);
    let configs = [config];
    if (config.stage.type === "linkContest") {
      configs = this.engine.linkConfigs || [];
    }
    let index = 0;
    for (let c = 0; c < state[S.linkPhase]; c++) {
      index += configs[c].idol.cards.length + configs[c].defaultCardIds.length;
    }

    let deckCards = [];
    const numCards = config.idol.cards.length + config.defaultCardIds.length;
    for (let i = 0; i < numCards; i++) {
      deckCards.push(index + i);
    }
    state[S.deckCards] = deckCards;
    shuffle(state[S.deckCards]);
    state[S.deckCards].sort((a, b) => {
      if (this.isForceInitialHand(state, a)) return 1;
      if (this.isForceInitialHand(state, b)) return -1;
      return 0;
    });
    state[S.handCards] = [];
    state[S.discardedCards] = [];
    state[S.removedCards] = [];
    state[S.turnCardsUsed] = 0;
    state[S.turnCardsUpgraded] = 0;
  }

  profileOf(state, card) {
    const entry = state[S.cardMap][card];
    if (this.profiledEntries[card] === entry) return this.profiles[card];
    const profile = getCardProfile(entry);
    this.profiledEntries[card] = entry;
    this.profiles[card] = profile;
    return profile;
  }

  isForceInitialHand(state, card) {
    const profile = this.profileOf(state, card);
    if (profile.forceInitialHand === null) {
      const entry = state[S.cardMap][card];
      const { c11n } = entry;
      profile.forceInitialHand = !!(
        skillCardOf(entry).forceInitialHand ||
        (c11n &&
          Object.keys(c11n)
            .filter((k) => c11n[k])
            .some((k) => Customizations.getById(k).forceInitialHand))
      );
    }
    return profile.forceInitialHand;
  }

  // Card queries

  // Returned lines are shared across calls and must not be mutated.
  getLines(state, card, attribute) {
    const profile = this.profileOf(state, card);
    let lines = profile.lines[attribute];
    if (lines === undefined) {
      lines = profile.lines[attribute] = this.computeLines(
        state[S.cardMap][card],
        attribute,
      ).map(normalizeEffect);
    }
    return lines;
  }

  computeLines(entry, attribute) {
    const { c11n } = entry;
    const skillCard = skillCardOf(entry);
    let attr = skillCard[attribute] || [];
    if (!c11n || !Object.keys(c11n).length) return attr;

    attr = attr.map((e) => ({ ...e }));
    for (let k in c11n) {
      const patches = Customizations.getById(k)[attribute] || [];
      for (let i = 0; i < patches.length; i++) {
        const patch = patches[i];
        if ((patch.level || 1) != c11n[k]) continue;

        if (patch.op === "append") {
          attr = attr.concat(patch.effect);
        } else if (patch.op === "patch") {
          const idx = attr.findIndex((e) => e.anchor === patch.anchor);
          if (idx < 0) {
            console.warn(
              `Customization ${k} references unknown anchor '@${patch.anchor}' on skill card ${skillCard.id}`,
            );
            continue;
          }
          attr[idx] = mergePatch(attr[idx], patch.delta);
        }
      }
    }

    return attr;
  }

  getConditions(state, card) {
    const profile = this.profileOf(state, card);
    if (profile.conditions === null) {
      profile.conditions = this.getLines(state, card, "conditions")
        .map((c) => c.conditions)
        .flat();
    }
    return profile.conditions;
  }

  getCostActions(state, card) {
    const profile = this.profileOf(state, card);
    if (profile.costActions === null) {
      profile.costActions = this.getLines(state, card, "cost")
        .map((c) => c.actions)
        .flat();
    }
    return profile.costActions;
  }

  // Walks every action in every effect, recursing into nested `effects`
  // (from conditional-phase blocks like `if:X { at:phase { Y } }`) so the
  // stage's `cardEffects & X` check matches cards where the relevant
  // action only appears in a deferred/conditional branch — parity with
  // legacy, which reads from a flat effects list where those actions are
  // already top-level entries. The returned Set is shared; don't mutate.
  getCardEffects(state, card) {
    if (card == null) return new Set();
    const profile = this.profileOf(state, card);
    if (profile.effectNames === null) {
      profile.effectNames = collectActionNames(
        this.getLines(state, card, "actions"),
        "effects",
        true,
      );
    }
    return profile.effectNames;
  }

  getCardCosts(state, card) {
    if (card == null) return new Set();
    const profile = this.profileOf(state, card);
    if (profile.costNames === null) {
      profile.costNames = collectActionNames(
        this.getLines(state, card, "cost"),
        "costs",
      );
    }
    return profile.costNames;
  }

  // A limited card is still discarded (not removed) when one of its
  // customizations lifts the limit.
  hasC11nLiftingLimit(state, card) {
    const profile = this.profileOf(state, card);
    if (profile.c11nNoLimit === null) {
      const c11n = state[S.cardMap][card].c11n;
      profile.c11nNoLimit = !!(
        c11n &&
        Object.keys(c11n)
          .map(Customizations.getById)
          .some((c) => c11n[c.id] && c?.limit === 0)
      );
    }
    return profile.c11nNoLimit;
  }

  getCardSourceType(state, card) {
    if (card == null) return null;
    const skillCard = skillCardOf(state[S.cardMap][card]);
    return skillCard.sourceType;
  }

  getCardRarity(state, card) {
    if (card == null) return null;
    const skillCard = skillCardOf(state[S.cardMap][card]);
    return skillCard.rarity;
  }

  // Card usability

  isCardUsable(state, card) {
    const skillCard = skillCardOf(state[S.cardMap][card]);

    if (state[S.noCardUseTurns]) return false;
    if (state[S.noActiveTurns] && skillCard.type == "active") return false;
    if (state[S.noMentalTurns] && skillCard.type == "mental") return false;
    for (let i = 0; i < NO_EFFECT_CARD_DEBUFFS.length; i++) {
      const { field, effect } = NO_EFFECT_CARD_DEBUFFS[i];
      if (state[field] && this.getCardEffects(state, card).has(effect)) {
        return false;
      }
    }

    const conditions = this.getConditions(state, card);
    for (let i = 0; i < conditions.length; i++) {
      if (!this.engine.evaluator.evaluateCondition(state, conditions[i])) {
        return false;
      }
    }

    const cost = this.getCostActions(state, card);
    const growth = state[S.cardMap][card].growth;
    const previewState = shallowCopy(state);
    previewState[S.phase] = "checkCost";
    for (let i = 0; i < cost.length; i++) {
      this.engine.executor.executeAction(previewState, cost[i], growth);
    }
    for (let i = 0; i < COST_FIELDS.length; i++) {
      if (previewState[COST_FIELDS[i]] < 0) return false;
    }

    return true;
  }

  // Card usage

  useCard(state, card, pile = S.handCards) {
    const usingFree = state[S.freeCardUses] > 0;
    const usingPaid = state[S.paidCardUses] > 0;
    const pileIndex = state[pile].indexOf(card);
    const skillCard = skillCardOf(state[S.cardMap][card]);

    // The card as played: スキルカードサポート's raise is undone before the
    // use ends, so entityEnd names it as it was here.
    const logEntity = skillCardLogEntity(state[S.cardMap][card]);
    this.logger.log(state, "entityStart", logEntity);

    this.logger.debug("Using card", skillCard.id, skillCard.name);

    state[S.usedCard] = card;

    this.engine.effectManager.triggerEffectsForPhase(
      state,
      "beforeCardUsed",
    );

    let conditionState = shallowCopy(state);
    this.logger.debug("Applying cost", skillCard.cost);

    const cost = this.getCostActions(state, card);
    const hasStaminaCost = cost.some(
      (action) => action.lhs === "cost" || action.lhs === "stamina",
    );
    let skipActions = false;
    if (usingFree) {
      // Skip cost entirely when using card free; wrapper (useRandomCardFree
      // / useSelectedCardFree / useAllCardsFree) manages the counter.
      // Free-use wrappers bypass isCardUsable, so re-check conditions here
      // and skip actions (but still emit cardUsed/afterCardUsed) if unmet.
      const conditions = this.getConditions(state, card);
      for (let i = 0; i < conditions.length; i++) {
        if (!this.engine.evaluator.evaluateCondition(state, conditions[i])) {
          skipActions = true;
          break;
        }
      }
    } else if (hasStaminaCost && state[S.nullifyCostCards]) {
      state[S.nullifyCostCards]--;
    } else if (
      hasStaminaCost &&
      skillCard.type === "active" &&
      state[S.nullifyCostActiveCards]
    ) {
      state[S.nullifyCostActiveCards]--;
    } else {
      state[S.phase] = "processCost";
      this.engine.executor.executeActions(state, cost, card);
      state[S.phase] = undefined;
    }

    state[pile].splice(pileIndex, 1);
    if (!usingFree && !usingPaid) {
      state[S.cardUsesRemaining]--;
    }

    // Growth a card makes as this one is used (第一印象) reaches the copy in
    // the deck, not this play: an H.I.F R1 replay plays アンダンテ+ with
    // 羽もじゃ（黄）'s +12 only, then 第一印象 grows it. Other growth
    // (P-items, stages) still reaches this play, as before.
    const outerInPlay = this.inPlay;
    this.inPlay = { card, entry: state[S.cardMap][card], cardGrown: false };
    this.engine.effectManager.triggerEffectsForPhase(
      state,
      "cardUsed",
      conditionState,
    );
    if (skillCard.type == "active") {
      this.engine.effectManager.triggerEffectsForPhase(
        state,
        "activeCardUsed",
        conditionState,
      );
    } else if (skillCard.type == "mental") {
      this.engine.effectManager.triggerEffectsForPhase(
        state,
        "mentalCardUsed",
        conditionState,
      );
    }

    const inPlay = this.inPlay;
    this.inPlay = outerInPlay;
    const deckEntry = state[S.cardMap][card];
    if (inPlay.cardGrown) state[S.cardMap][card] = inPlay.entry;

    if (!skipActions) {
      const actions = this.getLines(state, card, "actions");
      state[S.phase] = "processCard";
      if (state[S.doubleCardEffectCards] && skillCard.rarity !== "L") {
        state[S.doubleCardEffectCards]--;
        state[S.effectInstanceId]++;
        this.engine.effectManager.triggerEffects(state, actions, null, card);
      }
      state[S.effectInstanceId]++;
      this.engine.effectManager.triggerEffects(state, actions, null, card);
      state[S.phase] = undefined;
    }

    if (inPlay.cardGrown && state[S.cardMap][card] === inPlay.entry) {
      state[S.cardMap][card] = deckEntry;
    }

    state[S.cardsUsed]++;
    state[S.turnCardsUsed]++;
    if (skillCard.type == "active") {
      state[S.activeCardsUsed]++;
    }

    const beforeCardUsedState = conditionState;
    conditionState = shallowCopy(state);

    // スキルカードサポート raises a card for this one use: once used it is
    // back at its own level. Seen in the game: an H.I.F R2 replay plays
    // 手を伸ばした先に+ raised to ++, then 不屈の輝き+ grows
    // 「手を伸ばした先に+」 and its 再演 plays the + card's numbers.
    this.revertSupportUpgrade(state, card);

    if (state[S.thisCardHeld]) {
      state[S.thisCardHeld] = false;
    } else if (!skillCard.limit) {
      state[S.discardedCards].push(card);
    } else if (this.hasC11nLiftingLimit(state, card)) {
      state[S.discardedCards].push(card);
    } else {
      state[S.removedCards].push(card);
      this.engine.effectManager.triggerEffectsForPhase(
        state,
        "cardRemoved",
        conditionState,
      );
    }

    if (state[S.buffCostConsumed]) {
      this.engine.effectManager.triggerEffectsForPhase(
        state,
        "buffCostConsumed",
        beforeCardUsedState,
      );
      state[S.buffCostConsumed] = false;
    }

    this.engine.effectManager.triggerEffectsForPhase(
      state,
      "afterCardUsed",
      conditionState,
    );
    if (skillCard.type == "active") {
      this.engine.effectManager.triggerEffectsForPhase(
        state,
        "afterActiveCardUsed",
        conditionState,
      );
    } else if (skillCard.type == "mental") {
      this.engine.effectManager.triggerEffectsForPhase(
        state,
        "afterMentalCardUsed",
        conditionState,
      );
    }

    state[S.lastUsedCard] = state[S.usedCard];
    state[S.usedCard] = null;

    this.logger.log(state, "entityEnd", logEntity);

    // Free uses don't consume cardUsesRemaining, so they can't end the
    // turn — mirror legacy to keep parity across free-use chains (e.g.
    // `useAllFree[held]` triggered from a card's own actions while
    // cardUsesRemaining is already 0).
    if (!usingFree && !usingPaid && state[S.cardUsesRemaining] < 1) {
      this.engine.turnManager.endTurn(state);
    }
  }

  // Card manipulation

  grow(state, cards, actions) {
    for (let i = 0; i < cards.length; i++) {
      // Replace the entry + growth with fresh objects before mutating so
      // a parent state that shares the entry via shallow clone is not
      // affected (cardMap entries are shallow-cloned in cloneValue).
      const orig = state[S.cardMap][cards[i]];
      const card = { ...orig, growth: { ...orig.growth } };
      state[S.cardMap][cards[i]] = card;
      this.engine.executor.executeGrowthActions(state, cards[i], actions);
      this.logger.log(state, "growth", skillCardLogEntity(card));
      this.growInPlay(state, cards[i], actions);
    }
  }

  // While a card is being used, growth reaching it is kept apart for its
  // play: a card's growth (from a skill card's effect) is left out of it.
  growInPlay(state, card, actions) {
    const inPlay = this.inPlay;
    if (!inPlay || inPlay.card !== card) return;
    const type = state[S.triggeredEffect]?.source?.type;
    if (type === "skillCard" || type === "skillCardEffect") {
      inPlay.cardGrown = true;
      return;
    }
    const deckEntry = state[S.cardMap][card];
    state[S.cardMap][card] = {
      ...inPlay.entry,
      growth: { ...inPlay.entry.growth },
    };
    this.engine.executor.executeGrowthActions(state, card, actions);
    inPlay.entry = state[S.cardMap][card];
    state[S.cardMap][card] = deckEntry;
  }

  drawCard(state) {
    if (state[S.handCards].length >= 5) return;

    if (!state[S.deckCards].length) {
      if (!state[S.discardedCards].length) return;
      this.recycleDiscards(state);
    }

    const card = state[S.deckCards].pop();
    state[S.handCards].push(card);
    state[S.movedCard] = card;
    this.engine.effectManager.triggerEffectsForPhase(state, "cardMovedToHand");

    this.logger.debug(
      "Drew card",
      skillCardOf(state[S.cardMap][card]).name,
    );
    this.logger.log(state, "drawCard", skillCardLogEntity(state[S.cardMap][card]));
  }

  recycleDiscards(state) {
    shuffle(state[S.discardedCards]);
    state[S.deckCards] = state[S.discardedCards];
    state[S.discardedCards] = [];
    this.logger.debug("Recycled discard pile");
  }

  peekDeck(state) {
    return state[S.deckCards][state[S.deckCards].length - 1];
  }

  isUpgradable(state, card) {
    const skillCard = skillCardOf(state[S.cardMap][card]);
    return (
      !skillCard.upgraded &&
      skillCard.type != "trouble" &&
      skillCard.rarity != "L"
    );
  }

  upgrade(state, card) {
    // Replace the entry rather than mutating — cardMap entries are
    // shared-by-reference with parent states via cloneValue's shallow
    // clone.
    const orig = state[S.cardMap][card];
    state[S.cardMap][card] = { ...orig, id: orig.id + 1, upgradedInStage: true };
    state[S.turnCardsUpgraded]++;
  }

  // レッスン中強化 of a whole hand (フレッシュビネガー, 発動予約) also raises a
  // + card to ++, but only a copy whose + came from スキルカードサポート in
  // this stage (the support badge) and that no レッスン中強化 has raised yet.
  // Seen in the game: run #18 F02–F04 (アピールの基本+, 手拍子+, 可愛い仕草+,
  // each with the badge, to ++), run #16 F04 (発動予約: 200%スマイル to ++,
  // the deck's 手拍子+ stays +), run #18 初めての未来+ and run #11
  // 紅葉ランニング+ (deck +) stay +, and run #10 F02's second ビネガー leaves
  // the cards the first one raised.
  upgradeToPlusPlus(state, card) {
    const orig = state[S.cardMap][card];
    if (!orig.supportUpgraded || orig.upgradedInStage) return false;
    if (orig.level == 2 || !SkillCards.getPlusPlus(orig.id)) return false;
    // A レッスン中強化 is the card's own: it stays after use.
    const { supportBaseId, ...rest } = orig;
    state[S.cardMap][card] = { ...rest, level: 2, upgradedInStage: true };
    state[S.turnCardsUpgraded]++;
    return true;
  }

  // スキルカードサポート: raises a card one level (base to +, + to ++).
  // Returns false when there is no next level here: a ++ card, or a + card
  // whose ++ hasn't been read from the game yet. Whether it counts toward
  // turnCardsUpgraded hasn't been seen in the game, so it doesn't.
  supportUpgrade(state, card) {
    const orig = state[S.cardMap][card];
    const skillCard = skillCardOf(orig);
    let next;
    if (!skillCard.upgraded) {
      if (!this.isUpgradable(state, card)) return false;
      next = { id: orig.id + 1 };
    } else {
      if (orig.level == 2 || !SkillCards.getPlusPlus(orig.id)) return false;
      next = { level: 2 };
    }
    state[S.cardMap][card] = {
      ...orig,
      ...next,
      supportUpgraded: true,
      supportBaseId: orig.supportBaseId ?? orig.id,
    };
    return true;
  }

  // Undoes スキルカードサポート's raise: the card is back at its own level
  // (its own id, and never ++: スキルカードサポート doesn't raise a ++ card).
  revertSupportUpgrade(state, card) {
    const raised = state[S.cardMap][card];
    if (raised.supportBaseId === undefined) return;
    const { supportBaseId, supportUpgraded, level, ...rest } = raised;
    state[S.cardMap][card] = { ...rest, id: supportBaseId };
  }

  // Turn end: the hand goes to the discards, but a 自動除外 card goes to 除外
  // (autoExclude.js). exchangeHand discards a hand at no turn end, so it
  // keeps every card.
  discardHand(state, turnEnd = false) {
    if (turnEnd && AUTO_EXCLUDE.order == "discard") {
      this.autoExcludeHand(state);
    }
    while (state[S.handCards].length) {
      state[S.discardedCards].push(state[S.handCards].pop());
    }
  }

  isAutoExclude(state, card) {
    return !!skillCardOf(state[S.cardMap][card]).autoExclude;
  }

  autoExcludeHand(state) {
    const hand = state[S.handCards];
    const kept = [];
    let removed = 0;
    for (let i = 0; i < hand.length; i++) {
      if (!this.isAutoExclude(state, hand[i])) {
        kept.push(hand[i]);
        continue;
      }
      this.revertSupportUpgrade(state, hand[i]);
      state[S.removedCards].push(hand[i]);
      this.logger.log(state, "removeCard", skillCardLogEntity(state[S.cardMap][hand[i]]));
      removed++;
    }
    state[S.handCards] = kept;
    if (AUTO_EXCLUDE.cardRemovedTriggers) {
      for (let i = 0; i < removed; i++) {
        this.engine.effectManager.triggerEffectsForPhase(state, "cardRemoved");
      }
    }
  }

  // A 自動除外 card made during the run: with growthReachesNewKeys it starts
  // with the growth of one already in the run (autoExclude.js).
  inheritKeyGrowth(state, cardIdx) {
    if (!AUTO_EXCLUDE.growthReachesNewKeys) return;
    if (!this.isAutoExclude(state, cardIdx)) return;
    const entry = state[S.cardMap][cardIdx];
    for (let i = 0; i < cardIdx; i++) {
      const other = state[S.cardMap][i];
      if (other.baseId != entry.baseId || !other.growth) continue;
      if (!this.isAutoExclude(state, i)) continue;
      state[S.cardMap][cardIdx] = { ...entry, growth: { ...other.growth } };
      return;
    }
  }

  upgradeHand(state) {
    for (let i = 0; i < state[S.handCards].length; i++) {
      if (this.isUpgradable(state, state[S.handCards][i])) {
        this.upgrade(state, state[S.handCards][i]);
      } else {
        this.upgradeToPlusPlus(state, state[S.handCards][i]);
      }
    }
    this.logger.log(state, "upgradeHand");
  }

  exchangeHand(state) {
    const numCards = state[S.handCards].length;
    this.discardHand(state);
    this.logger.log(state, "exchangeHand");
    for (let i = 0; i < numCards; i++) {
      this.drawCard(state);
    }
  }

  // Which of `cards` (cardMap indices) a random effect takes. The strategy
  // may name it (Manual play mirrors the card the game showed); otherwise,
  // or when it names none, a random one, as before.
  // `ask` names the strategy's hook: pickRandomCard for cards already in the
  // run, pickRandomNewCard for skill card ids an effect adds.
  pickRandomIndex(state, cards, ask = "pickRandomCard") {
    const picked = this.engine.strategy?.[ask]?.(state, cards);
    if (Number.isInteger(picked) && picked >= 0 && picked < cards.length) {
      return picked;
    }
    return Math.floor(getRand() * cards.length);
  }

  upgradeRandomCardInHand(state) {
    let unupgradedCards = [];
    for (let i = 0; i < state[S.handCards].length; i++) {
      if (this.isUpgradable(state, state[S.handCards][i])) {
        unupgradedCards.push(state[S.handCards][i]);
      }
    }
    if (!unupgradedCards.length) return;
    const randomCard =
      unupgradedCards[this.pickRandomIndex(state, unupgradedCards)];
    this.upgrade(state, randomCard);
    this.logger.log(state, "upgradeRandomCardInHand", skillCardLogEntity(state[S.cardMap][randomCard]));
  }

  addRandomUpgradedCardToHand(state, rarities = ["R", "SR", "SSR"]) {
    if (state[S.handCards].length >= 5) return;

    const validSkillCards = SkillCards.getFiltered({
      rarities: rarities,
      plans: [this.getConfig(state).idol.plan, "free"],
      sourceTypes: ["produce"],
    }).filter((card) => card.upgraded);
    const skillCard =
      validSkillCards[
        this.pickRandomIndex(
          state,
          validSkillCards.map((card) => card.id),
          "pickRandomNewCard",
        )
      ];
    state[S.cardMap].push({
      id: skillCard.id,
      baseId: getBaseId(skillCard),
    });
    state[S.handCards].push(state[S.cardMap].length - 1);
    this.logger.log(state, "addCardToHand", {
      type: "skillCard",
      id: skillCard.id,
    });
  }

  addRandomBasicCardToDeckAtRandom(state, num) {
    const validSkillCards = [...new Set(this.getConfig(state).defaultCardIds)];
    if (!validSkillCards.length) return;
    for (let i = 0; i < num; i++) {
      const cardId =
        validSkillCards[Math.floor(getRand() * validSkillCards.length)];
      this.addCardToDeck(state, cardId);
    }
  }

  addCardToTopOfDeck(state, cardId) {
    const skillCard = SkillCards.getById(cardId);

    state[S.cardMap].push({
      id: skillCard.id,
      baseId: getBaseId(skillCard),
    });
    this.inheritKeyGrowth(state, state[S.cardMap].length - 1);
    state[S.deckCards].push(state[S.cardMap].length - 1);
    this.logger.log(state, "addCardToTopOfDeck", {
      type: "skillCard",
      id: skillCard.id,
    });
  }

  addCardToDeck(state, cardId) {
    const skillCard = SkillCards.getById(cardId);

    state[S.cardMap].push({
      id: skillCard.id,
      baseId: getBaseId(skillCard),
    });
    this.inheritKeyGrowth(state, state[S.cardMap].length - 1);
    const cardIdx = state[S.cardMap].length - 1;
    const insertPos = Math.floor(getRand() * (state[S.deckCards].length + 1));
    state[S.deckCards].splice(insertPos, 0, cardIdx);
    this.logger.log(state, "addCardToDeckAtRandom", {
      type: "skillCard",
      id: skillCard.id,
    });
  }

  addCardToHand(state, cardId) {
    if (state[S.handCards].length >= 5) return;
    const skillCard = SkillCards.getById(cardId);

    state[S.cardMap].push({
      id: skillCard.id,
      baseId: getBaseId(skillCard),
    });
    this.inheritKeyGrowth(state, state[S.cardMap].length - 1);
    state[S.handCards].push(state[S.cardMap].length - 1);
    this.logger.log(state, "addCardToHand", {
      type: "skillCard",
      id: skillCard.id,
    });
  }

  addCardToDiscarded(state, cardId) {
    const skillCard = SkillCards.getById(cardId);

    state[S.cardMap].push({
      id: skillCard.id,
      baseId: getBaseId(skillCard),
    });
    this.inheritKeyGrowth(state, state[S.cardMap].length - 1);
    state[S.discardedCards].push(state[S.cardMap].length - 1);
    this.logger.log(state, "addCardToDiscarded", {
      type: "skillCard",
      id: skillCard.id,
    });
  }

  moveCardToHand(state, cardId, exact) {
    if (state[S.handCards].length >= 5) return;

    let matchingCards = [];
    for (let pile of CARD_PILES) {
      for (let i = 0; i < state[pile].length; i++) {
        const cardIdx = state[pile][i];
        const card = state[S.cardMap][cardIdx];
        if (exact && hasCardId(card, cardId)) {
          matchingCards.push({ pile, index: i, cardIdx });
        } else if (!exact && card.baseId == cardId) {
          matchingCards.push({ pile, index: i, cardIdx });
        }
      }
    }

    if (!matchingCards.length) return;

    const pick =
      matchingCards[
        this.pickRandomIndex(
          state,
          matchingCards.map((c) => c.cardIdx),
        )
      ];
    state[pick.pile].splice(pick.index, 1);
    state[S.handCards].push(pick.cardIdx);

    state[S.movedCard] = pick.cardIdx;
    this.engine.effectManager.triggerEffectsForPhase(state, "cardMovedToHand");

    this.logger.log(state, "moveCardToHand", skillCardLogEntity(state[S.cardMap][pick.cardIdx]));
  }

  moveCardToHandFromDeckOrDiscards(state, cardId, exact) {
    if (state[S.handCards].length >= 5) return;

    let matchingCards = [];
    for (let pile of [S.deckCards, S.discardedCards]) {
      for (let i = 0; i < state[pile].length; i++) {
        const cardIdx = state[pile][i];
        const card = state[S.cardMap][cardIdx];
        if (exact && hasCardId(card, cardId)) {
          matchingCards.push({ pile, index: i, cardIdx });
        } else if (!exact && card.baseId == cardId) {
          matchingCards.push({ pile, index: i, cardIdx });
        }
      }
    }

    if (!matchingCards.length) return;

    const pick =
      matchingCards[
        this.pickRandomIndex(
          state,
          matchingCards.map((c) => c.cardIdx),
        )
      ];
    state[pick.pile].splice(pick.index, 1);
    state[S.handCards].push(pick.cardIdx);

    state[S.movedCard] = pick.cardIdx;
    this.engine.effectManager.triggerEffectsForPhase(state, "cardMovedToHand");

    this.logger.log(state, "moveCardToHand", skillCardLogEntity(state[S.cardMap][pick.cardIdx]));
  }

  // Hold actions

  hold(state, card) {
    // Idempotent: re-holding a card (e.g. when doubleCardEffectCards
    // doubles a holdThisCard action) is a no-op so the same index
    // doesn't end up duplicated across piles.
    if (card != null && !state[S.heldCards].includes(card)) {
      state[S.heldCards].push(card);
      this.logger.log(state, "holdCard", skillCardLogEntity(state[S.cardMap][card]));

      state[S.movedCard] = card;
      this.engine.effectManager.triggerEffectsForPhase(state, "cardMovedToHeld");
    }
  }

  enforceHoldLimit(state) {
    while (state[S.heldCards].length > 2) {
      const discardedCard = state[S.heldCards].shift();
      state[S.discardedCards].push(discardedCard);
      this.logger.log(state, "discardCard", skillCardLogEntity(state[S.cardMap][discardedCard]));
    }
  }

  holdCard(state, cardBaseId) {
    const card = state[S.cardMap].findIndex((c) => c.baseId == cardBaseId);
    for (let i = 0; i < CARD_PILES.length; i++) {
      const index = state[CARD_PILES[i]].indexOf(card);
      if (index != -1) {
        state[CARD_PILES[i]].splice(index, 1);
        this.hold(state, card);
        break;
      }
    }

    this.enforceHoldLimit(state);
  }

  holdThisCard(state) {
    this.hold(state, state[S.usedCard]);
    this.enforceHoldLimit(state);
    state[S.thisCardHeld] = true;
  }

  moveHeldCardsToHand(state) {
    const movedCards = [];
    while (state[S.heldCards].length) {
      const card = state[S.heldCards].pop();
      state[S.handCards].push(card);
      movedCards.push(card);
    }
    for (const card of movedCards) {
      state[S.movedCard] = card;
      this.engine.effectManager.triggerEffectsForPhase(
        state,
        "cardMovedToHand",
      );

      this.logger.log(state, "moveCardToHand", skillCardLogEntity(state[S.cardMap][card]));
    }
  }

  // Target-based card manipulation

  moveSelectedToHandByTarget(state, targetRule, num = 1) {
    if (state[S.nullifySelect]) return;
    if (state[S.handCards].length >= 5) return;

    const targetCards = this.getTargetRuleCards(state, targetRule, null);
    const cards = Array.from(targetCards);
    if (!cards.length) return;

    const indicesToMove = this.engine.strategy.pickCardsToMoveToHand(
      state,
      cards,
      Math.min(num, cards.length),
    );
    if (indicesToMove.length === 0) return;

    for (let j = 0; j < indicesToMove.length; j++) {
      if (state[S.handCards].length >= 5) break;
      const cardIdx = cards[indicesToMove[j]];
      for (let i = 0; i < CARD_PILES.length; i++) {
        const pileIndex = state[CARD_PILES[i]].indexOf(cardIdx);
        if (pileIndex !== -1) {
          state[CARD_PILES[i]].splice(pileIndex, 1);
          state[S.handCards].push(cardIdx);
          state[S.movedCard] = cardIdx;
          this.engine.effectManager.triggerEffectsForPhase(
            state,
            "cardMovedToHand",
          );
          this.logger.log(state, "moveCardToHand", skillCardLogEntity(state[S.cardMap][cardIdx]));
          break;
        }
      }
    }
  }

  holdSelectedByTarget(state, targetRule, num = 1, optional = false) {
    if (state[S.nullifySelect]) return;

    const targetCards = this.getTargetRuleCards(state, targetRule, null);
    const cards = Array.from(targetCards);
    if (!cards.length) return;

    const indicesToHold = this.engine.strategy.pickCardsToHold(
      state,
      cards,
      Math.min(num, cards.length),
      optional,
    );

    if (indicesToHold.length === 0) return;

    // Splice from each card's pile, then hold in original pick order so
    // enforceHoldLimit evicts the right one.
    for (let j = 0; j < indicesToHold.length; j++) {
      const cardIdx = cards[indicesToHold[j]];
      for (let i = 0; i < CARD_PILES.length; i++) {
        const pileIndex = state[CARD_PILES[i]].indexOf(cardIdx);
        if (pileIndex !== -1) {
          state[CARD_PILES[i]].splice(pileIndex, 1);
          break;
        }
      }
    }
    for (let j = 0; j < indicesToHold.length; j++) {
      this.hold(state, cards[indicesToHold[j]]);
    }

    this.enforceHoldLimit(state);
  }

  useRandomCardFree(state, targetRule) {
    const targetCards = this.getTargetRuleCards(state, targetRule);
    if (!targetCards.size) return;
    const cards = [...targetCards];
    const card = cards[this.pickRandomIndex(state, cards)];
    const pile = this.findCardPile(state, card);
    if (!pile) return;
    state[S.freeCardUses]++;
    this.useCard(state, card, pile);
    state[S.freeCardUses]--;
  }

  useAllCardsFree(state, targetRule) {
    const targetCards = this.getTargetRuleCards(state, targetRule);
    if (!targetCards.size) return;
    // Use all matching cards (check pile each time as cards may move)
    for (const card of targetCards) {
      const pile = this.findCardPile(state, card);
      if (pile) {
        state[S.freeCardUses]++;
        this.useCard(state, card, pile);
        state[S.freeCardUses]--;
      }
    }
  }

  useSelectedCard(state, targetRule, num = 1) {
    if (state[S.nullifySelect]) return;

    const targetCards = this.getTargetRuleCards(state, targetRule);
    const cards = [...targetCards];
    if (!cards.length) return;

    const indicesToUse = this.engine.strategy.pickCardsToUseFree(
      state,
      cards,
      Math.min(num, cards.length),
    );
    if (!indicesToUse || indicesToUse.length === 0) return;

    for (let j = 0; j < indicesToUse.length; j++) {
      const card = cards[indicesToUse[j]];
      const pile = this.findCardPile(state, card);
      if (pile) {
        if (this.isCardUsable(state, card)) {
          state[S.paidCardUses]++;
          this.useCard(state, card, pile);
          state[S.paidCardUses]--;
        } else {
          const pileIndex = state[pile].indexOf(card);
          state[pile].splice(pileIndex, 1);
          state[S.discardedCards].push(card);
        }
      }
    }
  }

  useSelectedCardFree(state, targetRule, num = 1) {
    if (state[S.nullifySelect]) return;

    const targetCards = this.getTargetRuleCards(state, targetRule);
    const cards = [...targetCards];
    if (!cards.length) return;

    const indicesToUse = this.engine.strategy.pickCardsToUseFree(
      state,
      cards,
      Math.min(num, cards.length),
    );
    if (!indicesToUse || indicesToUse.length === 0) return;

    for (let j = 0; j < indicesToUse.length; j++) {
      const card = cards[indicesToUse[j]];
      const pile = this.findCardPile(state, card);
      if (pile) {
        state[S.freeCardUses]++;
        this.useCard(state, card, pile);
        state[S.freeCardUses]--;
      }
    }
  }

  removeCardByTarget(state, targetRule) {
    const targetCards = this.getTargetRuleCards(state, targetRule, null);
    const piles = [S.deckCards, S.discardedCards, S.handCards];

    let candidates = [];
    for (let pile of piles) {
      for (let i = 0; i < state[pile].length; i++) {
        const cardIdx = state[pile][i];
        if (targetCards.has(cardIdx)) {
          candidates.push({ pile, index: i, cardIdx });
        }
      }
    }

    if (!candidates.length) return;
    const pick =
      candidates[
        this.pickRandomIndex(
          state,
          candidates.map((c) => c.cardIdx),
        )
      ];
    state[pick.pile].splice(pick.index, 1);
    state[S.removedCards].push(pick.cardIdx);
    this.logger.log(state, "removeCard", skillCardLogEntity(state[S.cardMap][pick.cardIdx]));
  }

  // UNVERIFIED: which piles 全て除外 reaches is not yet checked against a
  // capture.
  removeAllCardsByTarget(state, targetRule) {
    const targetCards = this.getTargetRuleCards(state, targetRule, null);
    const piles = [S.deckCards, S.discardedCards, S.handCards];
    for (const pile of piles) {
      // Walk backwards so splicing keeps the remaining indices valid.
      for (let i = state[pile].length - 1; i >= 0; i--) {
        const cardIdx = state[pile][i];
        if (!targetCards.has(cardIdx)) continue;
        state[pile].splice(i, 1);
        state[S.removedCards].push(cardIdx);
        this.logger.log(state, "removeCard", skillCardLogEntity(state[S.cardMap][cardIdx]));
      }
    }
  }

  moveAllToHandByTarget(state, targetRule) {
    const targetCards = this.getTargetRuleCards(state, targetRule, null);
    const piles = [S.deckCards, S.discardedCards, S.removedCards];
    let candidates = [];
    for (let pile of piles) {
      for (let i = 0; i < state[pile].length; i++) {
        const cardIdx = state[pile][i];
        if (targetCards.has(cardIdx))
          candidates.push({ pile, index: i, cardIdx });
      }
    }
    // Move in reverse-pile-index order to keep splicing indices valid.
    candidates.sort((a, b) => (a.pile === b.pile ? b.index - a.index : 0));
    for (const pick of candidates) {
      if (state[S.handCards].length >= 5) break;
      state[pick.pile].splice(pick.index, 1);
      state[S.handCards].push(pick.cardIdx);
      state[S.movedCard] = pick.cardIdx;
      this.engine.effectManager.triggerEffectsForPhase(
        state,
        "cardMovedToHand",
      );
      this.logger.log(state, "moveCardToHand", skillCardLogEntity(state[S.cardMap][pick.cardIdx]));
    }
  }

  moveAllToTopOfDeckByTarget(state, targetRule) {
    const targetCards = this.getTargetRuleCards(state, targetRule, null);
    const piles = [S.deckCards, S.discardedCards, S.removedCards];
    let candidates = [];
    for (let pile of piles) {
      for (let i = 0; i < state[pile].length; i++) {
        const cardIdx = state[pile][i];
        if (targetCards.has(cardIdx))
          candidates.push({ pile, index: i, cardIdx });
      }
    }
    candidates.sort((a, b) => (a.pile === b.pile ? b.index - a.index : 0));
    for (const pick of candidates) {
      state[pick.pile].splice(pick.index, 1);
      state[S.deckCards].push(pick.cardIdx);
      state[S.movedCard] = pick.cardIdx;
      this.logger.log(state, "moveCardToTopOfDeck", skillCardLogEntity(state[S.cardMap][pick.cardIdx]));
    }
  }

  // The bottom of the deck is index 0 (cards are drawn from the end).
  // Verified for 除外 (Idol Road 美鈴 STAGE 10, moveAllToBottomOfDeck[removed]):
  // the moved cards are drawn in the order they went to 除外, first-removed
  // first, after the cards already in the deck.
  // UNVERIFIED: which other piles this reaches, and their order.
  moveAllToBottomOfDeckByTarget(state, targetRule) {
    const targetCards = this.getTargetRuleCards(state, targetRule, null);
    const piles = [S.handCards, S.deckCards, S.discardedCards, S.removedCards];
    // Take every match out first, then put them under the deck, so moving
    // one card never shifts the deck index of another.
    const moved = [];
    for (const pile of piles) {
      const kept = [];
      for (const cardIdx of state[pile]) {
        (targetCards.has(cardIdx) ? moved : kept).push(cardIdx);
      }
      state[pile] = kept;
    }
    if (!moved.length) return;
    // moved is in pile order, so the first-removed goes nearest the top.
    state[S.deckCards] = [...moved].reverse().concat(state[S.deckCards]);
    for (const cardIdx of moved) {
      state[S.movedCard] = cardIdx;
      this.logger.log(state, "moveCardToBottomOfDeck", skillCardLogEntity(state[S.cardMap][cardIdx]));
    }
  }

  // Copies keep the original's growth and customizations.
  // UNVERIFIED: not yet checked against a capture.
  copySelectedToBottomOfDeckByTarget(state, targetRule, num = 1, optional = false) {
    if (state[S.nullifySelect]) return;

    const targetCards = this.getTargetRuleCards(state, targetRule, null);
    const cards = Array.from(targetCards);
    if (!cards.length) return;

    const selectedIndices = this.engine.strategy.pickCardsToCopy(
      state,
      cards,
      Math.min(num, cards.length),
      optional,
    );

    for (const selectedIndex of selectedIndices) {
      const original = state[S.cardMap][cards[selectedIndex]];
      if (original == null) continue;
      state[S.cardMap].push({ ...original });
      state[S.deckCards].unshift(state[S.cardMap].length - 1);
      this.logger.log(state, "addCardToBottomOfDeck", skillCardLogEntity(original));
    }
  }

  moveSelectedToTopOfDeckByTarget(state, targetRule, num = 1) {
    if (state[S.nullifySelect]) return;

    const targetCards = this.getTargetRuleCards(state, targetRule, null);
    const cards = Array.from(targetCards);
    if (!cards.length) return;

    const selectedIndices = this.engine.strategy.pickCardsToMoveToTopOfDeck(
      state,
      cards,
      Math.min(num, cards.length),
    );

    for (const selectedIndex of selectedIndices) {
      const cardIdx = cards[selectedIndex];
      if (cardIdx == null) continue;

      for (const pileName of CARD_PILES) {
        const pile = state[pileName];
        const pileIndex = pile.indexOf(cardIdx);
        if (pileIndex === -1) continue;

        pile.splice(pileIndex, 1);
        state[S.deckCards].push(cardIdx);
        state[S.movedCard] = cardIdx;
        this.logger.log(state, "moveCardToTopOfDeck", skillCardLogEntity(state[S.cardMap][cardIdx]));
        break;
      }
    }
  }

  holdRandomByTarget(state, targetRule, num = 1) {
    const targetCards = this.getTargetRuleCards(state, targetRule, null);
    const cards = Array.from(targetCards);
    if (!cards.length) return;
    for (let j = 0; j < num && cards.length > 0; j++) {
      const pickIndex = this.pickRandomIndex(state, cards);
      const cardIdx = cards.splice(pickIndex, 1)[0];
      for (let i = 0; i < CARD_PILES.length; i++) {
        const pileIdx = state[CARD_PILES[i]].indexOf(cardIdx);
        if (pileIdx !== -1) {
          state[CARD_PILES[i]].splice(pileIdx, 1);
          this.hold(state, cardIdx);
          break;
        }
      }
    }
    this.enforceHoldLimit(state);
  }

  holdAllByTarget(state, targetRule) {
    const targetCards = this.getTargetRuleCards(state, targetRule, null);
    for (const cardIdx of targetCards) {
      for (let i = 0; i < CARD_PILES.length; i++) {
        const pile = state[CARD_PILES[i]];
        const idx = pile.indexOf(cardIdx);
        if (idx !== -1) {
          pile.splice(idx, 1);
          this.hold(state, cardIdx);
          break;
        }
      }
    }
    this.enforceHoldLimit(state);
  }

  // Shared helper: find candidates matching a target rule in the given piles.
  findCardsMatchingTargetInPiles(state, targetRule, piles) {
    const targetCards = this.getTargetRuleCards(state, targetRule, null);
    const candidates = [];
    for (const pile of piles) {
      for (let i = 0; i < state[pile].length; i++) {
        const cardIdx = state[pile][i];
        if (targetCards.has(cardIdx)) {
          candidates.push({ pile, index: i, cardIdx });
        }
      }
    }
    return candidates;
  }

  // Shared helper: move a candidate card from its pile to the destination pile.
  // Caller is responsible for any further effects/logs that depend on the move.
  moveCardBetweenPiles(state, pick, destPile, candidates) {
    // Keep remaining candidate indices valid after the splice.
    if (candidates) {
      for (const c of candidates) {
        if (c.pile === pick.pile && c.index > pick.index) c.index--;
      }
    }
    state[pick.pile].splice(pick.index, 1);
    state[destPile].push(pick.cardIdx);
  }

  moveToHandByTarget(state, targetRule, num = 1) {
    if (state[S.handCards].length >= 5) return;

    // All piles — matches legacy `moveCardToHand` pile coverage. Hand itself
    // is included because legacy picks cards already in hand too (no-op move
    // that reorders to end of hand). Held-pile sources behave the same.
    const piles = [
      S.deckCards,
      S.discardedCards,
      S.removedCards,
      S.heldCards,
      S.handCards,
    ];
    const candidates = this.findCardsMatchingTargetInPiles(
      state,
      targetRule,
      piles,
    );

    for (let j = 0; j < num && candidates.length; j++) {
      if (state[S.handCards].length >= 5) break;

      const pickIndex = this.pickRandomIndex(
        state,
        candidates.map((c) => c.cardIdx),
      );
      const pick = candidates.splice(pickIndex, 1)[0];
      this.moveCardBetweenPiles(state, pick, S.handCards, candidates);

      state[S.movedCard] = pick.cardIdx;
      this.engine.effectManager.triggerEffectsForPhase(
        state,
        "cardMovedToHand",
      );

      this.logger.log(state, "moveCardToHand", skillCardLogEntity(state[S.cardMap][pick.cardIdx]));
    }
  }

  moveCardToTopOfDeck(state, cardId, exact = false) {
    let matchingCards = [];
    for (let pile of [S.deckCards, S.discardedCards, S.removedCards]) {
      for (let i = 0; i < state[pile].length; i++) {
        const cardIdx = state[pile][i];
        const card = state[S.cardMap][cardIdx];
        if (exact && hasCardId(card, cardId)) {
          matchingCards.push({ pile, index: i, cardIdx });
        } else if (!exact && card.baseId == cardId) {
          matchingCards.push({ pile, index: i, cardIdx });
        }
      }
    }

    if (!matchingCards.length) return;

    const pick =
      matchingCards[
        this.pickRandomIndex(
          state,
          matchingCards.map((c) => c.cardIdx),
        )
      ];
    state[pick.pile].splice(pick.index, 1);
    state[S.deckCards].push(pick.cardIdx);

    state[S.movedCard] = pick.cardIdx;

    this.logger.log(state, "moveCardToTopOfDeck", skillCardLogEntity(state[S.cardMap][pick.cardIdx]));
  }

  moveToTopOfDeckByTarget(state, targetRule, num = 1) {
    const candidates = this.findCardsMatchingTargetInPiles(state, targetRule, [
      S.handCards,
      S.deckCards,
      S.discardedCards,
      S.removedCards,
    ]);

    for (let j = 0; j < num && candidates.length; j++) {
      const pickIndex = this.pickRandomIndex(
        state,
        candidates.map((c) => c.cardIdx),
      );
      const pick = candidates.splice(pickIndex, 1)[0];
      this.moveCardBetweenPiles(state, pick, S.deckCards, candidates);
      state[S.movedCard] = pick.cardIdx;

      this.logger.log(state, "moveCardToTopOfDeck", skillCardLogEntity(state[S.cardMap][pick.cardIdx]));
    }
  }

  moveToDeckByTarget(state, targetRule) {
    const targetCards = this.getTargetRuleCards(state, targetRule, null);

    let candidates = [];
    for (let i = 0; i < state[S.removedCards].length; i++) {
      const cardIdx = state[S.removedCards][i];
      if (targetCards.has(cardIdx)) {
        candidates.push({ index: i, cardIdx });
      }
    }

    candidates.sort((a, b) => b.index - a.index);
    for (let pick of candidates) {
      state[S.removedCards].splice(pick.index, 1);
      const insertIndex = Math.floor(
        getRand() * (state[S.deckCards].length + 1),
      );
      state[S.deckCards].splice(insertIndex, 0, pick.cardIdx);

      this.logger.log(state, "moveCardToDeckAtRandom", skillCardLogEntity(state[S.cardMap][pick.cardIdx]));
    }
  }
}
