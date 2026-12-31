"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  fixCustomizationGroups,
  getDefaultParams,
  getSimulatorUrl,
  getStage,
  deserializePDrinkIds,
  deserializePDrinkTurns,
  deserializeStartStamina,
  knownStageId,
  isProduceExamStageId,
  customStageOf,
} from "gakumas-loadout";
import { usePathname } from "@/i18n/routing";
import LoadoutUrlContext from "@/contexts/LoadoutUrlContext";
import WorkspaceContext from "@/contexts/WorkspaceContext";
import {
  getMemorySlotCustomizations,
  getMemorySlotSkillCardIds,
  setMemorySlot,
} from "@/utils/memorySlots";
import { synchronizeLinkLoadouts } from "@/utils/linkLoadouts";
import { fitPItemSlots } from "@/utils/pItemSlots";

const LoadoutContext = createContext();

export const LoadoutActionsContext = createContext();

export function LoadoutContextProvider({ children }) {
  const pathname = usePathname();
  const { loadoutFromUrl, loadoutsFromUrl, updateUrl } =
    useContext(LoadoutUrlContext);
  const { setPlan } = useContext(WorkspaceContext);

  const initialLoadout = loadoutsFromUrl[0] || loadoutFromUrl;

  const [memorySlots, setMemorySlots] = useState([null, null]);
  const [stageId, setStageId] = useState(initialLoadout.stageId);
  const [enterPercents, setEnterPercents] = useState(
    !!initialLoadout.enterPercents
  );
  // A custom stage, or a produce exam's turn order and 応援
  // ({ turnTypes, cheers }; cheers only once the player enters them).
  const [customStage, setCustomStage] = useState(
    isProduceExamStageId(initialLoadout.stageId)
      ? initialLoadout.customStage
      : null,
  );
  const [supportBonus, setSupportBonus] = useState(initialLoadout.supportBonus);
  const [params, setParams] = useState(initialLoadout.params);
  // Fitted to the stage's slots from the start, so a link with fewer slots
  // (an older link: 3 P-items) isn't rewritten after it opens, which would
  // count as the visitor changing it.
  const [pItemIds, setPItemIds] = useState(() =>
    fitPItemSlots(
      initialLoadout.pItemIds,
      isProduceExamStageId(initialLoadout.stageId),
    ),
  );
  // Held only in produce exams; kept while another stage is picked so going
  // back to the exam restores them, but never passed to other stages.
  const [pDrinkIds, setPDrinkIds] = useState(() =>
    deserializePDrinkIds(initialLoadout.pDrinkIds?.join("-")),
  );
  const [pDrinkTurns, setPDrinkTurns] = useState(() =>
    deserializePDrinkTurns(initialLoadout.pDrinkTurns?.join("-")),
  );
  // The 体力 a produce exam starts at (null = max). Held like the drinks.
  const [startStamina, setStartStamina] = useState(
    initialLoadout.startStamina ?? null,
  );
  const [skillCardIdGroups, setSkillCardIdGroups] = useState(() =>
    initialLoadout.skillCardIdGroups.map((skillCardIds) =>
      getMemorySlotSkillCardIds({ skillCardIds }),
    ),
  );
  const [customizationGroups, setCustomizationGroups] = useState(() =>
    fixCustomizationGroups(
      skillCardIdGroups,
      initialLoadout.customizationGroups,
    ),
  );

  const stage = useMemo(
    () => getStage(stageId, customStage),
    [stageId, customStage],
  );

  const loadout = useMemo(
    () => ({
      stageId,
      enterPercents,
      customStage:
        stageId == "custom"
          ? customStage
          : isProduceExamStageId(stageId)
            ? customStageOf(stage)
            : {},
      supportBonus,
      params,
      pItemIds,
      pDrinkIds: isProduceExamStageId(stageId) ? pDrinkIds : [0, 0, 0],
      pDrinkTurns: isProduceExamStageId(stageId) ? pDrinkTurns : [0, 0, 0],
      startStamina: isProduceExamStageId(stageId) ? startStamina : null,
      skillCardIdGroups,
      customizationGroups,
    }),
    [
      stageId,
      enterPercents,
      customStage,
      stage,
      supportBonus,
      params,
      pItemIds,
      pDrinkIds,
      pDrinkTurns,
      startStamina,
      skillCardIdGroups,
      customizationGroups,
    ]
  );

  const [currentLoadoutIndex, setCurrentLoadoutIndex] = useState(0);
  const [loadouts, setLoadouts] = useState(
    loadoutsFromUrl.length ? loadoutsFromUrl : [loadout]
  );

  const simulatorUrl = useMemo(
    () => getSimulatorUrl(loadout, loadouts),
    [loadout, loadouts]
  );

  const setLoadout = useCallback((loadout) => {
    // Phase tabs set their own index right after this.
    setCurrentLoadoutIndex(0);
    setStageId(knownStageId(loadout.stageId));
    setEnterPercents(!!loadout.enterPercents);
    if (loadout.stageId == "custom") {
      let custom = { ...loadout.customStage };
      if (Array.isArray(custom.firstTurns)) {
        const length = custom.firstTurns.length;
        custom.firstTurns = custom.firstTurns.reduce((acc, cur) => {
          acc[cur] = 1 / length;
          return acc;
        }, {});
      }
      setCustomStage(custom);
    } else if (isProduceExamStageId(loadout.stageId)) {
      const { turnTypes, cheers, clearScore, perfectScore, bonusPercent } =
        loadout.customStage || {};
      setCustomStage({
        turnTypes,
        cheers,
        clearScore,
        perfectScore,
        bonusPercent,
      });
    }
    setSupportBonus(loadout.supportBonus);
    setMemorySlots([null, null]);
    setParams(loadout.params);
    setPItemIds(loadout.pItemIds);
    if (isProduceExamStageId(loadout.stageId)) {
      setPDrinkIds(deserializePDrinkIds(loadout.pDrinkIds?.join("-")));
      setPDrinkTurns(deserializePDrinkTurns(loadout.pDrinkTurns?.join("-")));
      setStartStamina(deserializeStartStamina(loadout.startStamina));
    }
    const groups = loadout.skillCardIdGroups.map((skillCardIds) =>
      getMemorySlotSkillCardIds({ skillCardIds }),
    );
    setSkillCardIdGroups(groups);
    setCustomizationGroups(
      fixCustomizationGroups(groups, loadout.customizationGroups),
    );
  }, []);

  useEffect(() => {
    if (["sense", "logic", "anomaly"].includes(stage.plan)) {
      setPlan(stage.plan);
    }
  }, [stage]);

  // Update browser URL when the loadout changes
  useEffect(() => {
    if (pathname !== "/simulator") return;
    updateUrl(loadout, loadouts);
  }, [loadout, loadouts]);

  // Update link loadouts when loadout changes
  useEffect(() => {
    if (stage.type == "linkContest") {
      const phaseCount = Math.max(1, stage.linkTurnCounts.length);
      setLoadouts((cur) =>
        synchronizeLinkLoadouts(cur, loadout, currentLoadoutIndex, phaseCount)
      );
      if (currentLoadoutIndex >= phaseCount) {
        setCurrentLoadoutIndex(phaseCount - 1);
      }
    }
  }, [loadout, currentLoadoutIndex, stage]);

  useEffect(() => {
    // 4 slots, or in a produce exam one empty slot after the last filled one.
    setPItemIds((cur) => fitPItemSlots(cur, isProduceExamStageId(stageId)));
  }, [pItemIds, stageId]);

  const stageRef = useRef(stage);
  stageRef.current = stage;
  const memorySlotsRef = useRef(memorySlots);
  memorySlotsRef.current = memorySlots;
  const paramsRef = useRef(params);
  paramsRef.current = params;

  const clear = useCallback(() => {
    setMemorySlots([null, null]);
    setParams(getDefaultParams(stageRef.current));
    setPItemIds([0, 0, 0, 0]);
    setPDrinkIds([0, 0, 0]);
    setPDrinkTurns([0, 0, 0]);
    setStartStamina(null);
    setSkillCardIdGroups([
      [0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0],
    ]);
    setCustomizationGroups([
      [{}, {}, {}, {}, {}, {}],
      [{}, {}, {}, {}, {}, {}],
    ]);
  }, []);

  const replacePItemId = useCallback((index, itemId) => {
    setPItemIds((cur) => {
      const next = [...cur];
      next[index] = itemId;
      return next;
    });
  }, []);

  const replacePDrinkId = useCallback((index, drinkId) => {
    setPDrinkIds((cur) => {
      const next = [...cur];
      next[index] = drinkId;
      return next;
    });
  }, []);

  const setPDrinkTurn = useCallback((index, turn) => {
    setPDrinkTurns((cur) => {
      const next = [...cur];
      next[index] = turn;
      return next;
    });
  }, []);

  const swapPItemIds = useCallback((indexA, indexB) => {
    setPItemIds((cur) => {
      const next = [...cur];
      [next[indexA], next[indexB]] = [next[indexB], next[indexA]];
      return next;
    });
  }, []);

  const replaceCustomizations = useCallback((index, customizations) => {
    setCustomizationGroups((cur) => {
      const curCustomizations = [].concat(...cur);
      const updatedCustomizations = [...curCustomizations];
      updatedCustomizations[index] = customizations;
      let chunks = [];
      for (let i = 0; i < updatedCustomizations.length; i += 6) {
        chunks.push(updatedCustomizations.slice(i, i + 6));
      }
      return chunks;
    });
  }, []);

  const replaceSkillCardId = useCallback((index, cardId) => {
    let changed = false;
    setSkillCardIdGroups((cur) => {
      const skillCardIds = [].concat(...cur);
      const updatedSkillCardIds = [...skillCardIds];
      if (cardId != updatedSkillCardIds[index]) {
        changed = true;
      }
      updatedSkillCardIds[index] = cardId;
      let chunks = [];
      for (let i = 0; i < updatedSkillCardIds.length; i += 6) {
        chunks.push(updatedSkillCardIds.slice(i, i + 6));
      }
      return chunks;
    });
    if (changed) {
      replaceCustomizations(index, []);
    }
  }, [replaceCustomizations]);

  const swapSkillCardIds = useCallback((indexA, indexB) => {
    setSkillCardIdGroups((cur) => {
      const skillCardIds = [].concat(...cur);
      const temp = skillCardIds[indexA];
      skillCardIds[indexA] = skillCardIds[indexB];
      skillCardIds[indexB] = temp;
      let chunks = [];
      for (let i = 0; i < skillCardIds.length; i += 6) {
        chunks.push(skillCardIds.slice(i, i + 6));
      }
      return chunks;
    });

    setCustomizationGroups((cur) => {
      const curCustomizations = [].concat(...cur);
      const temp = curCustomizations[indexA];
      curCustomizations[indexA] = curCustomizations[indexB];
      curCustomizations[indexB] = temp;
      let chunks = [];
      for (let i = 0; i < curCustomizations.length; i += 6) {
        chunks.push(curCustomizations.slice(i, i + 6));
      }
      return chunks;
    });
  }, []);

  const insertSkillCardIdGroup = useCallback((groupIndex) => {
    setSkillCardIdGroups((cur) => {
      const updatedSkillCardIds = [...cur];
      updatedSkillCardIds.splice(groupIndex, 0, [0, 0, 0, 0, 0, 0]);
      return updatedSkillCardIds;
    });
    setCustomizationGroups((cur) => {
      const updatedCustomizations = [...cur];
      // One entry per card slot: replaceCustomizations and swapSkillCardIds
      // index customizations as one flat list cut into groups of 6.
      updatedCustomizations.splice(
        groupIndex,
        0,
        Array.from({ length: 6 }, () => ({})),
      );
      return updatedCustomizations;
    });
  }, []);

  const deleteSkillCardIdGroup = useCallback((groupIndex) => {
    setSkillCardIdGroups((cur) => {
      const updatedSkillCardIds = [...cur];
      updatedSkillCardIds.splice(groupIndex, 1);
      return updatedSkillCardIds;
    });
    setCustomizationGroups((cur) => {
      const updatedCustomizations = [...cur];
      updatedCustomizations.splice(groupIndex, 1);
      return updatedCustomizations;
    });
  }, []);

  const swapSkillCardIdGroups = useCallback((groupIndexA, groupIndexB) => {
    setSkillCardIdGroups((cur) => {
      const updatedSkillCardIds = [...cur];
      const temp = updatedSkillCardIds[groupIndexA];
      updatedSkillCardIds[groupIndexA] = updatedSkillCardIds[groupIndexB];
      updatedSkillCardIds[groupIndexB] = temp;
      return updatedSkillCardIds;
    });
    setCustomizationGroups((cur) => {
      const updatedCustomizations = [...cur];
      const temp = updatedCustomizations[groupIndexA];
      updatedCustomizations[groupIndexA] = updatedCustomizations[groupIndexB];
      updatedCustomizations[groupIndexB] = temp;
      return updatedCustomizations;
    });
  }, []);

  const selectStage = useCallback((stageId, customStage) => {
    const hasDefaultParams = getDefaultParams(stageRef.current).every(
      (p, i) => p == paramsRef.current[i],
    );
    setStageId(stageId);
    setCustomStage(customStage);
    if (hasDefaultParams) {
      setParams(getDefaultParams(getStage(stageId, customStage)));
    }
  }, []);

  // The turn order a produce exam shows in game, one entry per turn.
  const setTurnType = useCallback((turnIndex, type) => {
    const stage = stageRef.current;
    const next = [...stage.turnTypes];
    next[turnIndex] = type;
    setCustomStage({ ...customStageOf(stage), turnTypes: next });
  }, []);

  // The turns of an exam with no row, as the player's exam shows them.
  // 応援 past the last turn go with it.
  const setTurnTypes = useCallback((turnTypes) => {
    const stage = stageRef.current;
    const custom = { ...customStageOf(stage), turnTypes };
    if (custom.cheers) {
      custom.cheers = custom.cheers.filter(
        (cheer) => cheer.turn <= turnTypes.length,
      );
    }
    setCustomStage(custom);
  }, []);

  // The 応援 a produce exam shows in game; null goes back to the exam's own.
  const setCheers = useCallback((cheers) => {
    const { cheers: _, ...custom } = customStageOf(stageRef.current);
    setCustomStage(cheers ? { ...custom, cheers } : custom);
  }, []);

  // A lesson's CLEAR and Perfect lines and its stat % (clearScore,
  // perfectScore, bonusPercent); null clears one.
  const setLessonField = useCallback((key, value) => {
    setCustomStage({ ...customStageOf(stageRef.current), [key]: value });
  }, []);

  const setMemory = useCallback((memory, index) => {
    const stage = stageRef.current;
    const multiplier = stage.type !== "linkContest" && index ? 0.2 : 1;
    const applied = setMemorySlot(
      { params: paramsRef.current, slots: memorySlotsRef.current },
      index,
      memory.params,
      multiplier,
    );

    setMemorySlots(applied.slots);
    setParams(applied.params);
    if (index == 0) {
      setPItemIds(memory.pItemIds);
    }
    setSkillCardIdGroups((cur) => {
      const next = [...cur];
      next[index] = getMemorySlotSkillCardIds(memory);
      return next;
    });
    setCustomizationGroups((cur) => {
      const next = [...cur];
      next[index] = getMemorySlotCustomizations(memory);
      return next;
    });
  }, []);

  const actions = useMemo(
    () => ({
      setLoadout,
      setMemory,
      selectStage,
      setTurnType,
      setCheers,
      setTurnTypes,
      setLessonField,
      setSupportBonus,
      setEnterPercents,
      setParams,
      replacePItemId,
      replacePDrinkId,
      setPDrinkTurn,
      setStartStamina,
      swapPItemIds,
      replaceSkillCardId,
      swapSkillCardIds,
      replaceCustomizations,
      clear,
      insertSkillCardIdGroup,
      deleteSkillCardIdGroup,
      swapSkillCardIdGroups,
      setLoadouts,
      setCurrentLoadoutIndex,
    }),
    [
      setLoadout,
      setMemory,
      selectStage,
      setTurnType,
      setCheers,
      setTurnTypes,
      setLessonField,
      replacePItemId,
      replacePDrinkId,
      setPDrinkTurn,
      swapPItemIds,
      replaceSkillCardId,
      swapSkillCardIds,
      replaceCustomizations,
      clear,
      insertSkillCardIdGroup,
      deleteSkillCardIdGroup,
      swapSkillCardIdGroups,
    ]
  );

  const value = useMemo(
    () => ({
      ...actions,
      loadout,
      stage,
      simulatorUrl,
      loadouts,
      currentLoadoutIndex,
    }),
    [actions, loadout, stage, simulatorUrl, loadouts, currentLoadoutIndex]
  );

  return (
    <LoadoutActionsContext.Provider value={actions}>
      <LoadoutContext.Provider value={value}>
        {children}
      </LoadoutContext.Provider>
    </LoadoutActionsContext.Provider>
  );
}

export default LoadoutContext;
