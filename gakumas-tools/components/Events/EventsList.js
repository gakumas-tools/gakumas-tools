"use client";
import { memo } from "react";
import { useLocale, useTranslations } from "next-intl";
import Button from "@/components/Button";
import { formatEventTime } from "./eventTime";
import styles from "./Events.module.scss";

// The events page: every event, newest first, with when it's open.
function EventsList({ events }) {
  const t = useTranslations("Events");
  const locale = useLocale();

  return (
    <div className={styles.events}>
      <div className={styles.card}>
        <h2 className={styles.title}>{t("title")}</h2>
        <p className={styles.hint}>{t("hint")}</p>
      </div>
      {events.map((event) => (
        <div key={event.id} className={styles.card}>
          <h3 className={styles.eventName}>{t("eventName", { id: event.id })}</h3>
          <p className={styles.when}>
            {t(`status.${event.status}`, {
              opens: formatEventTime(event.opensAt, locale),
              closes: formatEventTime(event.closesAt, locale),
            })}
          </p>
          <p>{t(`rules.${event.id}`)}</p>
          <div>
            <Button href={`/events/${event.id}`} style="primary">
              {event.status == "closed" ? t("seeBoard") : t("open")}
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}

export default memo(EventsList);
