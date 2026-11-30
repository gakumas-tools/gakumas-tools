"use client";
import { memo, useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import Button from "@/components/Button";
import LoadoutSummary from "@/components/LoadoutHistory/LoadoutSummary";
import { MAX_ENTRIES_PER_DAY } from "@/utils/events";
import EventBoard from "./EventBoard";
import EventPlay from "./EventPlay";
import { formatEventTime } from "./eventTime";
import styles from "./Events.module.scss";

const TYPES = ["vocal", "dance", "visual"];

// One event: its rules, its stage, the loadout everyone plays, manual play
// on its seed, and its board.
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

  const { stage, loadout } = event;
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
          <li>{t("ruleFixedLoadout")}</li>
          <li>{t("ruleReplay")}</li>
          <li>{t("ruleBest", { max: MAX_ENTRIES_PER_DAY })}</li>
          <li>{t("ruleSignIn")}</li>
        </ul>
        <h3 className={styles.heading}>{t("loadoutTitle")}</h3>
        <p className={styles.hint}>
          {t("params", {
            vocal: loadout.params[0],
            dance: loadout.params[1],
            visual: loadout.params[2],
            stamina: loadout.params[3],
          })}
        </p>
        <LoadoutSummary loadout={loadout} showStage={false} />
      </div>

      <div className={styles.card}>
        <EventPlay event={event} onEntered={refresh} />
      </div>

      <div className={styles.card}>
        <h3 className={styles.heading}>{t("boardTitle")}</h3>
        {mine?.score != null && (
          <p>
            {t("yourBest", {
              score: mine.score.toLocaleString(),
              rank: mine.rank,
              tries: mine.tries,
            })}
          </p>
        )}
        <EventBoard board={board} />
      </div>
    </div>
  );
}

export default memo(EventPage);
