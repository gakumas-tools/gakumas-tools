import { useMemo } from "react";
import { FaCircleArrowUp, FaRotateLeft } from "react-icons/fa6";
import Button from "@/components/Button";
import Logs from "@/components/SimulatorLogs/Logs";
import { structureLogs } from "@/utils/simulator";
import HoldModal from "./HoldModal";
import NewCardModal from "./NewCardModal";
import styles from "./ManualPlay.module.scss";

export default function ManualPlay({
  logs,
  pendingDecision,
  onDecision,
  onUndo,
  undoLabel,
  idolId,
  topHref = "#simulator_loadout",
}) {
  const structuredLogs = useMemo(() => structureLogs(logs), [logs]);

  return (
    <div className={styles.manualPlay}>
      {structuredLogs && (
        <>
          <Logs
            logs={structuredLogs}
            idolId={idolId}
            pendingDecision={pendingDecision}
            onDecision={onDecision}
          />

          <div className={styles.footer}>
            {onUndo && (
              <Button style="blue-secondary" size="sm" onClick={onUndo}>
                <FaRotateLeft />
                {undoLabel}
              </Button>
            )}
            <a className={styles.toTop} href={topHref}>
              Top
              <FaCircleArrowUp />
            </a>
          </div>
        </>
      )}
      {[
        "HOLD_SELECTION",
        "MOVE_TO_HAND_SELECTION",
        "MOVE_TO_TOP_OF_DECK_SELECTION",
        "USE_CARD_FREE_SELECTION",
        "GROW_SELECTION",
        "RANDOM_SELECTION",
      ].includes(pendingDecision?.type) && (
        <HoldModal
          decision={pendingDecision}
          onDecision={onDecision}
          idolId={idolId}
        />
      )}
      {pendingDecision?.type == "NEW_CARD_SELECTION" && (
        <NewCardModal
          decision={pendingDecision}
          onDecision={onDecision}
          idolId={idolId}
        />
      )}
    </div>
  );
}
