"use client";
import { memo, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import Button from "@/components/Button";
import LoadoutSummary from "@/components/LoadoutHistory/LoadoutSummary";
import LoadoutContext from "@/contexts/LoadoutContext";
import { eventLimits, eventLoadout } from "@/utils/eventLoadout";
import { MAX_ENTRIES_PER_DAY, takesOwnLoadout } from "@/utils/events";
import EventBoard from "./EventBoard";
import EventPlay from "./EventPlay";
import { formatEventTime } from "./eventTime";
import styles from "./Events.module.scss";

const TYPES = ["vocal", "dance", "visual"];

// One event: its rules, its stage, the loadout everyone plays (or, in an
// event that takes your own, the one in the simulator), manual play on its
// seed, and its board.
function EventPage({ event, board: initialBoard }) {
  const t = useTranslations("Events");
  const locale = useLocale();
  const [board, setBoard] = useState(initialBoard);
  const [mine, setMine] = useState(null);

  const refresh = useCallback(async () => {
    const res = await fetch(`/api/events/${event.id}`, { cache: "no-store" });
    if (!res.ok) return;
    const body = await res.json();
    setBoard(body.board);
    setMine(body.mine);
  }, [event.id]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const own = takesOwnLoadout(event);
  const { loadout: simulatorLoadout } = useContext(LoadoutContext);
  // In an own-loadout event, the simulator's loadout as the site will play
  // it, or why it can't be.
  const { loadout, problem } = useMemo(
    () =>
      own ? eventLoadout(event, simulatorLoadout) : { loadout: event.loadout },
    [own, event, simulatorLoadout],
  );
  const shown = own ? simulatorLoadout : event.loadout;
  const limits = eventLimits(event);

  const { stage } = event;
  const turns = TYPES.reduce((sum, type) => sum + stage.turnCounts[type], 0);

  return (
    <div className={styles.events}>
      <div className={styles.card} id="event_top">
        <div>
          <Button href="/events" size="sm">
            {t("allEvents")}
          </Button>
        </div>
        <h2 className={styles.title}>{t("eventName", { id: event.id })}</h2>
        <p className={styles.when}>
          {t(`status.${event.status}`, {
            opens: formatEventTime(event.opensAt, locale),
            closes: formatEventTime(event.closesAt, locale),
          })}
        </p>
        <h3 className={styles.heading}>{t("rulesTitle")}</h3>
        <ul className={styles.rules}>
          <li>{t(`rules.${event.id}`)}</li>
          <li>{t("ruleStage", { season: stage.season, turns })}</li>
          <li>
            {t("ruleCriteria", {
              vocal: Math.round(stage.criteria.vocal * 100),
              dance: Math.round(stage.criteria.dance * 100),
              visual: Math.round(stage.criteria.visual * 100),
            })}
          </li>
          <li>{t("ruleSameDraws")}</li>
          {own ? (
            <>
              <li>
                {t("ruleOwnLoadout", {
                  param: limits.param.toLocaleString("en-US"),
                  stamina: limits.stamina,
                  bonus: +((event.supportBonus ?? 0) * 100).toFixed(2),
                })}
              </li>
              <li>{t("ruleBoardLoadout")}</li>
            </>
          ) : (
            <li>{t("ruleFixedLoadout")}</li>
          )}
          <li>{t("ruleReplay")}</li>
          <li>{t("ruleRescore")}</li>
          <li>{t("ruleBest", { max: MAX_ENTRIES_PER_DAY })}</li>
          <li>{t("ruleSignIn")}</li>
        </ul>
        <h3 className={styles.heading}>
          {t(own ? "yourLoadoutTitle" : "loadoutTitle")}
        </h3>
        {own && <p className={styles.hint}>{t("yourLoadoutHint")}</p>}
        <p className={styles.hint}>
          {t("params", {
            vocal: shown.params[0],
            dance: shown.params[1],
            visual: shown.params[2],
            stamina: shown.params[3],
          })}
        </p>
        <LoadoutSummary loadout={shown} showStage={false} />
        {own && problem && (
          <p className={styles.error}>
            {t("loadoutProblem", { reason: t(`problems.${problem}`) })}
          </p>
        )}
        {own && (
          <div>
            <Button href="/simulator" size="sm">
              {t("editInSimulator")}
            </Button>
          </div>
        )}
      </div>

      <div className={styles.card}>
        <EventPlay
          event={event}
          loadout={loadout}
          sendLoadout={own}
          onEntered={refresh}
        />
      </div>

      <div className={styles.card}>
        <h3 className={styles.heading}>{t("boardTitle")}</h3>
        {mine?.score != null && (
          <p>
            {t("yourBest", {
              score: mine.score.toLocaleString("en-US"),
              rank: mine.rank,
              tries: mine.tries,
            })}
          </p>
        )}
        <EventBoard board={board} showLoadouts={own} />
      </div>
    </div>
  );
}

export default memo(EventPage);
