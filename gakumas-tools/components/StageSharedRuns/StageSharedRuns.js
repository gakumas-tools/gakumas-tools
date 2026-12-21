"use client";
import { memo, useContext, useEffect, useState } from "react";
import { signIn, useSession } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { FaChevronDown } from "react-icons/fa6";
import { PIdols, SkillCards } from "gakumas-data";
import gkImg from "gakumas-images";
import Button from "@/components/Button";
import ConfirmModal from "@/components/ConfirmModal";
import Image from "@/components/Image";
import Input from "@/components/Input";
import SharedLoadoutsList from "@/components/SharedLoadoutsList";
import ModalContext from "@/contexts/ModalContext";
import SimulationRunsContext from "@/contexts/SimulationRunsContext";
import { MAX_NAME_LENGTH } from "@/utils/apiValidation";
import { Link } from "@/i18n/routing";
import c from "@/utils/classNames";
import { countUse } from "@/utils/countUse";
import {
  LIST_RETURN_PARAM,
  keepPendingListing,
  listReturnUrl,
  takePendingListing,
} from "@/utils/pendingListing";
import { getIdolName, pIdolLabel } from "@/utils/simulationRun";
import {
  SHARED_LOADOUT_DAYS,
  isListableStageId,
  placeAmongRuns,
  stageSeason,
} from "@/utils/stageListing";
import styles from "./StageSharedRuns.module.scss";

// Runs other players listed for the stage being simulated, best first. Closed
// until opened, so it costs nothing unless someone looks. yourRun is the
// result on screen, if it's for this loadout: it gets a row of its own at the
// place its median would take, so a player sees where they stand, and can list
// it there (save, share and show on the stage's page) in one step. Listing
// signed out signs in first; the run is kept for the tab meanwhile, and on the
// way back (?list=1) the panel opens on it, ready to name and list.
// "Opened by N players", or nothing if no one else has opened it yet.
function openedByText(tRun, run) {
  if (!(run.openedBy > 0)) return null;
  return run.openedByMore
    ? tRun("openedByMore", { count: run.openedBy })
    : tRun("openedBy", { count: run.openedBy });
}

// An Idol Road stage is ranked per P-idol, as in the game: one board per
// STAGE for each P-idol, so perPIdol shows only pIdolId's runs (and asks for
// a P-idol when the loadout has none).
function StageSharedRuns({
  stageId,
  perPIdol = false,
  pIdolId = null,
  yourRun: runOnScreen,
}) {
  const t = useTranslations("StageSharedRuns");
  const tDex = useTranslations("Dex");
  const tRun = useTranslations("SharedRun");
  const tStage = useTranslations("StagePage");
  const [open, setOpen] = useState(false);
  // Loadouts players are sharing as links for the stage, by stage id: with
  // the runs, as on the stage's page. A failed read just shows none.
  const [loadoutsByStage, setLoadoutsByStage] = useState({});
  const [byStage, setByStage] = useState({});
  const [failed, setFailed] = useState(false);
  const { data: session, status } = useSession();
  const { setModal } = useContext(ModalContext);
  const { listRun } = useContext(SimulationRunsContext);
  // { runId, step: "naming" | "busy" | "done" | "error", name }
  const [listing, setListing] = useState(null);
  // Back from signing in to list a run: read at mount, before the simulator
  // rewrites the URL. The run kept for it stands in for the result on screen
  // (gone with the page) until there's a new one.
  const searchParams = useSearchParams();
  const [returning] = useState(
    () => searchParams?.get(LIST_RETURN_PARAM) == "1",
  );
  const [pendingRun, setPendingRun] = useState(null);
  useEffect(() => {
    if (!returning) return;
    let run = null;
    try {
      run = takePendingListing(window.sessionStorage, stageId);
    } catch {
      // Storage blocked: nothing was kept.
    }
    if (!run) return;
    setPendingRun(run);
    setOpen(true);
    setListing({ runId: run.id, step: "naming", name: "" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [returning]);
  const yourRun = runOnScreen || pendingRun;

  const yourMedian = yourRun?.stats?.median;
  const yourListing = listing?.runId === yourRun?.id ? listing : null;

  const board = perPIdol ? pIdolId : null;
  const season = stageSeason(stageId);
  const needsPIdol = perPIdol && !board;
  const key = board ? `${stageId}:${board}` : String(stageId);
  const runs = byStage[key];
  const sharing = loadoutsByStage[stageId];

  useEffect(() => {
    if (!open || !isListableStageId(stageId) || needsPIdol || runs) return;
    let cancelled = false;
    setFailed(false);
    fetch(`/api/share?stage=${stageId}${board ? `&pIdol=${board}` : ""}`)
      .then((res) => {
        if (!res.ok) throw new Error(`GET /api/share failed with ${res.status}`);
        return res.json();
      })
      .then((list) => {
        if (!cancelled) setByStage((cur) => ({ ...cur, [key]: list }));
      })
      .catch((err) => {
        console.error(err);
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [open, stageId, board, needsPIdol, key, runs]);

  useEffect(() => {
    if (!open || !isListableStageId(stageId) || sharing) return;
    let cancelled = false;
    fetch(`/api/shared-loadouts?stage=${stageId}`)
      .then((res) => (res.ok ? res.json() : []))
      .catch(() => [])
      .then((list) => {
        if (!cancelled) setLoadoutsByStage((cur) => ({ ...cur, [stageId]: list }));
      });
    return () => {
      cancelled = true;
    };
  }, [open, stageId, sharing]);

  if (!isListableStageId(stageId)) return null;

  function startListing() {
    countUse("stageListStarted");
    if (status !== "authenticated") {
      const run = yourRun;
      setModal(
        <ConfirmModal
          message={t("signInToList")}
          onConfirm={() => {
            countUse("stageListSignIn");
            try {
              keepPendingListing(window.sessionStorage, run, stageId);
            } catch {
              // Storage blocked: they come back to List again.
            }
            signIn("discord", {
              callbackUrl: listReturnUrl(window.location.href),
            });
          }}
        />,
      );
      return;
    }
    setListing({ runId: yourRun.id, step: "naming", name: "" });
  }

  async function submitListing() {
    if (yourListing?.step == "busy") return;
    const run = yourRun;
    const name = yourListing.name.trim() || null;
    setListing({ ...yourListing, step: "busy" });
    try {
      await listRun(run, name);
      countUse("stageListed");
      setListing({ runId: run.id, step: "done" });
      // Fetch again, so the run shows with the stats the server simulated.
      setByStage(({ [key]: _, ...rest }) => rest);
    } catch (err) {
      console.error(err);
      setListing({ ...yourListing, step: "error" });
    }
  }

  const yourCard = yourRun?.derived?.signatureCardId
    ? SkillCards.getById(yourRun.derived.signatureCardId)
    : null;

  const place =
    runs && !failed && yourListing?.step != "done"
      ? placeAmongRuns(runs, yourMedian)
      : null;
  const yourRow = place && (
    <li key="yours" className={styles.yours}>
      <div className={styles.row}>
        <span className={styles.rank} />
        {yourCard ? (
          <Image
            src={gkImg(yourCard).icon}
            width={32}
            height={32}
            alt={yourCard.name}
            draggable={false}
          />
        ) : (
          <span className={styles.placeholder} />
        )}
        <span className={styles.text}>
          <span className={styles.name}>{t("yourRun")}</span>
          <span className={styles.meta}>
            {place.below
              ? t("belowTop", { count: runs.length })
              : t("place", { rank: place.rank, count: runs.length + 1 })}
          </span>
        </span>
        <span className={styles.score}>
          {Math.round(yourMedian).toLocaleString()}
        </span>
      </div>
      {!yourListing && (
        <Button
          className={styles.listYours}
          style="blue-secondary"
          size="sm"
          onClick={startListing}
        >
          {t("listYours")}
        </Button>
      )}
      {yourListing && yourListing.step != "done" && (
        <div className={styles.listForm}>
          <Input
            type="text"
            className={styles.listName}
            value={yourListing.name}
            placeholder={t("namePlaceholder")}
            maxLength={MAX_NAME_LENGTH}
            disabled={yourListing.step == "busy"}
            onChange={(name) => setListing({ ...yourListing, name })}
            onKeyDown={(e) => {
              if (e.key == "Enter") submitListing();
            }}
            autoFocus
          />
          {session?.user?.name && (
            <p className={styles.shownAs}>
              {tRun("shownAs", { name: session.user.name })}
            </p>
          )}
          <Button
            style="blue"
            size="sm"
            disabled={yourListing.step == "busy"}
            onClick={submitListing}
          >
            {yourListing.step == "busy" ? t("listing") : t("list")}
          </Button>
          <Button
            style="secondary"
            size="sm"
            disabled={yourListing.step == "busy"}
            onClick={() => setListing(null)}
          >
            {t("cancel")}
          </Button>
          {yourListing.step == "error" && (
            <span className={styles.error}>{t("listFailed")}</span>
          )}
        </div>
      )}
    </li>
  );

  let body;
  if (needsPIdol) body = <div className={styles.note}>{t("pickPIdol")}</div>;
  else if (failed) body = <div className={styles.note}>{t("failed")}</div>;
  else if (!runs) body = <div className={styles.note}>{t("loading")}</div>;
  else if (!runs.length) {
    body = (
      <>
        <div className={styles.note}>{t("empty")}</div>
        {yourRow && <ol className={styles.list}>{yourRow}</ol>}
      </>
    );
  }
  else {
    body = (
      <ol className={styles.list}>
        {runs.flatMap((run, i) => {
          const card = run.derived?.signatureCardId
            ? SkillCards.getById(run.derived.signatureCardId)
            : null;
          const pIdol = run.derived?.pIdolId
            ? PIdols.getById(run.derived.pIdolId)
            : null;
          const plan = pIdol?.plan || card?.plan;
          const idol = getIdolName(run.derived?.idolId);
          const median = run.stats?.median;
          const row = (
            <li key={run.id}>
              <Link href={`/s/${run.id}`} className={styles.row}>
                <span className={styles.rank}>{i + 1}</span>
                {card ? (
                  <Image
                    src={gkImg(card).icon}
                    width={32}
                    height={32}
                    alt={card.name}
                    draggable={false}
                  />
                ) : (
                  <span className={styles.placeholder} />
                )}
                <span className={styles.text}>
                  <span className={styles.name}>
                    {run.name || t("untitled")}
                  </span>
                  <span className={styles.meta}>
                    {[
                      run.sharedBy && tRun("sharedBy", { name: run.sharedBy }),
                      idol,
                      plan && plan != "free" && tDex(`plans.${plan}`),
                      openedByText(tRun, run),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
                <span className={styles.score}>
                  {median == null ? "—" : Math.round(median).toLocaleString()}
                </span>
              </Link>
            </li>
          );
          return i === place?.index ? [yourRow, row] : [row];
        })}
        {place?.index === runs.length && yourRow}
      </ol>
    );
  }

  return (
    <section className={styles.stageSharedRuns}>
      <button
        type="button"
        className={styles.toggle}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <span>
          {board
            ? t("titlePIdol", { pIdol: pIdolLabel(board) || "" })
            : t("title")}
        </span>
        <FaChevronDown className={c(styles.chevron, open && styles.open)} />
      </button>
      {open && (
        <div className={styles.body}>
          {body}
          {sharing?.length > 0 && (
            <>
              <div className={styles.sharingTitle}>
                {tStage("sharingLoadouts")}
              </div>
              <div className={styles.hint}>
                {tStage("sharingLoadoutsNote", { days: SHARED_LOADOUT_DAYS })}
              </div>
              <SharedLoadoutsList loadouts={sharing} />
            </>
          )}
          {runs?.length > 0 && (
            <Link
              href={{
                pathname: "/shared",
                query: {
                  stage: String(stageId),
                  sort: "top",
                  ...(board ? { pIdol: String(board) } : {}),
                },
              }}
              className={styles.seeAll}
            >
              {t("seeAll")}
            </Link>
          )}
          {season && (
            <Link
              href={{ pathname: "/shared", query: { season: String(season) } }}
              className={styles.seeAll}
            >
              {t("seeSeason", { season })}
            </Link>
          )}
          {yourListing?.step == "done" ? (
            <div className={styles.hint}>{t("listedNote")}</div>
          ) : (
            // With your result's row on screen, its own button lists it.
            !yourRow &&
            !needsPIdol && <div className={styles.hint}>{t("howToList")}</div>
          )}
        </div>
      )}
    </section>
  );
}

export default memo(StageSharedRuns);
