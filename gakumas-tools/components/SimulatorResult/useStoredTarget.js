import { useCallback, useEffect, useState } from "react";

const STORAGE_PREFIX = "simulatorTarget:";
const EVENT = "simulator-target";

function read(stageId) {
  try {
    const saved = parseInt(localStorage.getItem(STORAGE_PREFIX + stageId), 10);
    return saved > 0 ? saved : null;
  } catch {
    return null;
  }
}

// The target score the player set for a stage, kept in localStorage and
// shared by every component showing it (the result's field, Compare's rows),
// so changing it in one place updates the others.
export default function useStoredTarget(stageId) {
  const [target, setTarget] = useState(null);

  useEffect(() => {
    if (stageId == null) return;
    setTarget(read(stageId));
    function onChange(e) {
      if (e.detail?.stageId === stageId) setTarget(e.detail.target);
    }
    window.addEventListener(EVENT, onChange);
    return () => window.removeEventListener(EVENT, onChange);
  }, [stageId]);

  const change = useCallback(
    (value) => {
      const next = value > 0 ? value : null;
      setTarget(next);
      if (stageId == null) return;
      try {
        if (next) localStorage.setItem(STORAGE_PREFIX + stageId, next);
        else localStorage.removeItem(STORAGE_PREFIX + stageId);
      } catch {
        // storage blocked: the target still works for this visit.
      }
      window.dispatchEvent(
        new CustomEvent(EVENT, { detail: { stageId, target: next } }),
      );
    },
    [stageId],
  );

  return [target, change];
}
