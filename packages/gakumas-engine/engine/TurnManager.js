import {
  FULL_POWER_EFFECTS,
  FULL_POWER_CHANGED_EFFECTS,
  GOOD_IMPRESSION_EFFECTS,
  S,
} from "../constants";
import EngineComponent from "./EngineComponent";
import { getRand, shallowCopy, shuffle } from "../utils";

// A skill card's own at:startOfTurn effects (its 再演) come after the other
// turn-start effects and the turn's draw: a H.I.F replay (佑芽) shows
// 破竹の勢い+, then センブリソーダ's draw, then 叶えた夢は、いまも+'s 再演.
// Their conditions are still read as the turn starts: 星南's 光り輝く道しるべ+
// 再演 fires on the turn 頂点の輝き+ adds, though turnsRemaining is 2 by then.
const isCardOwnEffect = (effect) =>
  effect.source?.type === "skillCard" && effect.source.primary === true;
const notCardOwnEffect = (effect) => !isCardOwnEffect(effect);

export default class TurnManager extends EngineComponent {
  constructor(engine) {
    super(engine);

    this.variableResolvers = {
      isVocalTurn: (state) => this.getTurnType(state) == "vocal",
      isDanceTurn: (state) => this.getTurnType(state) == "dance",
      isVisualTurn: (state) => this.getTurnType(state) == "visual",
    };
  }

  initializeState(state) {
    state[S.turnsElapsed] = 0;
    state[S.turnsRemaining] = this.getConfig(state).stage.turnCount;
    state[S.turnTypes] = this.generateTurnTypes();
    state[S.linkPhase] = 0;
    state[S.unfreshPhase] = false;
  }

  getTurnType(state) {
    return state[S.turnTypes][
      Math.min(state[S.turnsElapsed], this.getConfig(state).stage.turnCount - 1)
    ];
  }

  getTurnMultiplier(state) {
    const turnType = this.getTurnType(state);
    return this.getConfig(state).typeMultipliers[turnType];
  }

  generateTurnTypes() {
    const { turnCounts, firstTurns, criteria, turnTypes } =
      this.engine.config.stage;
    if (turnTypes) return [...turnTypes];

    // Initialize remaining counts for each turn type
    const remainingTurns = { ...turnCounts };

    // Pick first turn based on configured distribution
    const rand = getRand();
    let firstTurn = "vocal";
    if (rand > firstTurns.vocal) firstTurn = "dance";
    if (rand > firstTurns.vocal + firstTurns.dance) firstTurn = "visual";
    remainingTurns[firstTurn]--;

    // Pick last turns based on stage criteria, one of each type with turns left
    const sortedTypes = Object.keys(criteria).sort(
      (a, b) => criteria[b] - criteria[a]
    );
    const lastTurns = sortedTypes
      .slice()
      .reverse()
      .filter((type) => remainingTurns[type] > 0);
    lastTurns.forEach((t) => remainingTurns[t]--);

    let randomTurns = [];
    for (let k in remainingTurns) {
      for (let i = 0; i < remainingTurns[k]; i++) {
        randomTurns.push(k);
      }
    }
    shuffle(randomTurns);

    return [firstTurn, ...randomTurns, ...lastTurns];
  }

  startTurn(state, forceInitialHand = false) {
    this.logger.debug("Starting turn", state[S.turnsElapsed] + 1);

    this.logger.log(state, "startTurn", {
      num: state[S.turnsElapsed] + 1,
      type: this.getTurnType(state),
      multiplier: this.getTurnMultiplier(state),
    });

    state[S.cardUsesRemaining] = 1;
    state[S.unfreshPhase] = true;

    // "Next turn" reservations made while this turn starts belong to the next turn
    const effectsBeforeTurnStart = state[S.effects].length;

    state[S.prevStance] = "none";
    this.engine.effectManager.triggerEffects(state, FULL_POWER_EFFECTS);
    this.engine.effectManager.triggerEffectsForPhase(
      state,
      "beforeStartOfTurn"
    );
    const effectsBeforeStartOfTurn = state[S.effects].length;
    const startOfTurnConditions = shallowCopy(state);
    this.engine.effectManager.triggerEffectsForPhase(
      state,
      "startOfTurn",
      null,
      effectsBeforeStartOfTurn,
      notCardOwnEffect,
    );

    // Draw cards
    const cardsToDraw = Math.max(
      3 - this.engine.buffManager.getHandDecrease(state),
      0,
    );
    for (let i = 0; i < cardsToDraw; i++) {
      this.engine.cardManager.drawCard(state);
    }
    this.engine.effectManager.triggerEffects(state, FULL_POWER_CHANGED_EFFECTS);

    // Add forced initial hand cards
    if (state[S.turnsElapsed] == 0 || forceInitialHand) {
      for (let i = 0; i < 2; i++) {
        const card = this.engine.cardManager.peekDeck(state);
        if (
          card != null &&
          this.engine.cardManager.isForceInitialHand(state, card)
        ) {
          this.engine.cardManager.drawCard(state);
        }
      }
    }

    this.engine.effectManager.triggerEffectsForPhase(state, "afterStartOfTurn");
    this.engine.effectManager.triggerEffectsForPhase(
      state,
      "startOfTurn",
      startOfTurnConditions,
      effectsBeforeStartOfTurn,
      isCardOwnEffect,
    );
    this.engine.effectManager.triggerEffectsForPhase(
      state,
      "turn",
      null,
      effectsBeforeTurnStart
    );
    this.engine.effectManager.triggerEffectsForPhase(state, "everyTurn");
    state[S.unfreshPhase] = false;
  }

  endTurn(state) {
    // Recover stamina if turn ended by player
    if (state[S.cardUsesRemaining] > 0) {
      const { idol, stage } = this.getConfig(state);
      state[S.stamina] = Math.min(
        state[S.stamina] + (stage.skipStamina ?? 2),
        idol.params.stamina
      );
      this.engine.effectManager.triggerEffectsForPhase(state, "turnSkipped");
    }

    // Trigger effects
    this.engine.effectManager.triggerEffectsForPhase(state, "endOfTurn");

    // Good impression
    const goodImpressionTurnsTimes = state[S.goodImpressionTurnsTimesBuffs].reduce(
      (acc, cur) => acc + cur.amount,
      1
    );
    for (let i = 0; i < goodImpressionTurnsTimes; i++) {
      this.engine.effectManager.triggerEffects(state, GOOD_IMPRESSION_EFFECTS);
    }

    // Decrement buff turns
    this.engine.buffManager.decrementBuffTurns(state);

    // Reset one turn fields
    state[S.cardUsesRemaining] = 0;
    state[S.turnCardsUsed] = 0;
    state[S.turnCardsUpgraded] = 0;
    if (state[S.enthusiasmExtensionTurns] > 0) {
      state[S.enthusiasmExtensionTurns]--;
    } else {
      state[S.enthusiasm] = 0;
    }

    this.engine.effectManager.decrementTtl(state);
    this.engine.effectManager.decrementDelay(state);
    this.engine.effectManager.clearExpiredEffects(state);

    // Discard hand. A card スキルカードサポート raised that goes unused is
    // back at its own level: seen in the game, an H.I.F R2 replay draws
    // 至高のエンタメ raised to + on turn 4, ends the turn without it, and
    // draws it again on turn 5 as 至高のエンタメ.
    for (const card of state[S.handCards]) {
      this.engine.cardManager.revertSupportUpgrade(state, card);
    }
    this.engine.cardManager.discardHand(state);

    state[S.turnsElapsed]++;
    state[S.turnsRemaining]--;

    // メタモルフォーゼ (支度) becomes (披露) once the first half of the
    // stage's turns has ended
    if (
      state[S.metamorphosis] == "metamorphosisPreparation" &&
      state[S.turnsElapsed] >=
        Math.floor(this.getConfig(state).stage.turnCount / 2)
    ) {
      state[S.metamorphosis] = "metamorphosisPerformance";
    }

    this.logger.pushGraphData(state);

    // Start next turn
    if (state[S.turnsRemaining] > 0) {
      let forceInitialHand = false;
      const stageConfig = this.getConfig(state).stage;
      if (stageConfig.type === "linkContest") {
        const { linkPhaseChangeTurns } = stageConfig;
        for (let i = 0; i < linkPhaseChangeTurns.length; i++) {
          if (
            state[S.turnsElapsed] == linkPhaseChangeTurns[i] &&
            i < this.engine.linkConfigs.length - 1
          ) {
            this.engine.changeIdol(state);
            forceInitialHand = true;
            break;
          }
        }
      }

      this.startTurn(state, forceInitialHand);
    }
  }
}
