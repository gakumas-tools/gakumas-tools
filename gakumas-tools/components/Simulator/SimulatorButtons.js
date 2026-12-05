"use client";
import { memo, useContext, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import {
  FaCheck,
  FaCircleExclamation,
  FaFileImport,
  FaFlask,
  FaRegCopy,
  FaRegFloppyDisk,
  FaRegTrashCan,
  FaShareNodes,
} from "react-icons/fa6";
import Button from "@/components/Button";
import ConfirmModal from "@/components/ConfirmModal";
import ModalLoading from "@/components/Modal/ModalLoading";
import LoadoutsModal from "@/components/SimulationRuns/LoadoutsModal";
import useSimulatorShare from "@/components/ShareModal/useSimulatorShare";
import LoadoutContext from "@/contexts/LoadoutContext";
import ModalContext from "@/contexts/ModalContext";
import { countUse } from "@/utils/countUse";
import styles from "./Simulator.module.scss";

const LoadoutExplorerModal = dynamic(
  () => import("@/components/LoadoutExplorerModal"),
  { ssr: false, loading: ModalLoading },
);

const SimulatorLoadoutImporterModal = dynamic(
  () => import("@/components/SimulatorLoadoutImporterModal"),
  { ssr: false, loading: ModalLoading },
);

// `run`: the result on screen, if any, so Share can offer its link too.
function SimulatorButtons({ run }) {
  const t = useTranslations("SimulatorButtons");

  const { clear, loadout, setLoadout, simulatorUrl, stage } =
    useContext(LoadoutContext);
  const { setModal } = useContext(ModalContext);
  const openShare = useSimulatorShare(run);
  const [copyStatus, setCopyStatus] = useState(null);
  const copiedTimerRef = useRef(null);

  useEffect(
    () => () => {
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
    },
    [],
  );

  return (
    <div className={styles.buttons} data-export-hide="true">
      <Button
        style="red-secondary"
        size="sm"
        onClick={() =>
          setModal(
            <ConfirmModal
              message={t("confirm")}
              confirmLabel={t("clear")}
              danger
              onConfirm={clear}
            />,
          )
        }
      >
        <FaRegTrashCan />
        <span className={styles.buttonText}>{t("clear")}</span>
      </Button>

      <Button
        style="blue-secondary"
        size="sm"
        onClick={() => setModal(<LoadoutsModal />)}
      >
        <FaRegFloppyDisk />
        <span className={styles.buttonText}>{t("openLoadouts")}</span>
      </Button>

      <Button
        style="blue-secondary"
        size="sm"
        onClick={() =>
          setModal(
            <SimulatorLoadoutImporterModal
              stageId={loadout.stageId}
              onImport={(imported) => setLoadout({ ...loadout, ...imported })}
            />,
          )
        }
      >
        <FaFileImport />
        <span className={styles.buttonText}>{t("import")}</span>
      </Button>

      {/* Not for link stages yet: their phases share one deck. */}
      {stage.type != "linkContest" && (
        <Button
          style="blue-secondary"
          size="sm"
          onClick={() => setModal(<LoadoutExplorerModal />)}
        >
          <FaFlask />
          <span className={styles.buttonText}>{t("explore")}</span>
        </Button>
      )}

      {!!simulatorUrl && (
        <>
          <Button
            style="blue-secondary"
            size="sm"
            title={copyStatus === "failed" ? t("copyFailed") : undefined}
            ariaLabel={copyStatus === "failed" ? t("copyFailed") : undefined}
            onClick={async () => {
              let status = "copied";
              try {
                await navigator.clipboard.writeText(simulatorUrl);
                countUse("simulatorUrlCopied");
              } catch (err) {
                console.error(err);
                status = "failed";
              }
              setCopyStatus(status);
              if (copiedTimerRef.current) {
                clearTimeout(copiedTimerRef.current);
              }
              copiedTimerRef.current = setTimeout(
                () => setCopyStatus(null),
                3000,
              );
            }}
          >
            {copyStatus === "copied" ? (
              <FaCheck className={styles.copied} />
            ) : copyStatus === "failed" ? (
              <FaCircleExclamation className={styles.copyFailed} />
            ) : (
              <FaRegCopy />
            )}
            <span className={styles.buttonText}>URL</span>
          </Button>
          <Button
            style="blue-secondary"
            size="sm"
            onClick={() => openShare("loadout")}
          >
            <FaShareNodes />
            <span className={styles.buttonText}>{t("share")}</span>
          </Button>
        </>
      )}
    </div>
  );
}

export default memo(SimulatorButtons);
