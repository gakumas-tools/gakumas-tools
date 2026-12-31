"use client";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { signIn, useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { IdolConfig } from "gakumas-engine";
import Button from "@/components/Button";
import ManualPlay from "@/components/Simulator/ManualPlay";
import styles from "./Events.module.scss";

// Plays an event by hand with `loadout`, one prompt at a time on the
// server, which keeps the seed: each answer goes there with the ones before
// it, and what the next prompt shows comes back (api/events/[id]/step).
// The answers given are then entered (with the loadout, if the event takes
// the player's own: sendLoadout). Without a loadout there's no play. The
// score shown is the server's, the one its replay of the entry reaches.
function EventPlay({ event, loadout, sendLoadout = false, onEntered }) {
  const t = useTranslations("Events");
  const { status: sessionStatus } = useSession();
  const [logs, setLogs] = useState(null);
  const [pending, setPending] = useState(null);
  const [played, setPlayed] = useState(null);
  const [entered, setEntered] = useState(null);
  const [error, setError] = useState(null);
  const [sending, setSending] = useState(false);
  // The play in hand: its answers so far, and the loadout it's played with.
  const playRef = useRef(null);

  const idolId = useMemo(
    () => (loadout ? new IdolConfig(loadout).idolId : undefined),
    [loadout],
  );

  useEffect(() => () => playRef.current?.controller.abort(), []);

  async function step(current) {
    try {
      const res = await fetch(`/api/events/${event.id}/step`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          answers: current.answers,
          ...(sendLoadout && { loadout: current.loadout }),
        }),
        signal: current.controller.signal,
      });
      if (playRef.current !== current) return;
      const body = await res.json().catch(() => ({}));
      if (playRef.current !== current) return;
      if (!res.ok) {
        setPending(null);
        setError(res.status == 429 ? t("tooManySteps") : t("playFailed"));
        return;
      }
      setLogs(body.logs);
      if (body.prompt) {
        setPending(body.prompt);
      } else {
        setPending(null);
        setPlayed({
          score: body.score,
          answers: current.answers,
          loadout: current.loadout,
        });
      }
    } catch (err) {
      if (current.controller.signal.aborted) return;
      console.error(err);
      setPending(null);
      setError(t("playFailed"));
    }
  }

  function play() {
    playRef.current?.controller.abort();
    const current = { answers: [], loadout, controller: new AbortController() };
    playRef.current = current;
    setPlayed(null);
    setEntered(null);
    setError(null);
    setPending(null);
    setLogs(null);
    step(current);
  }

  function decide(value) {
    const current = playRef.current;
    if (!current || !pending) return;
    setPending(null);
    current.answers.push(value);
    step(current);
  }

  async function enter() {
    setSending(true);
    setError(null);
    try {
      const res = await fetch(`/api/events/${event.id}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          answers: played.answers,
          ...(sendLoadout && { loadout: played.loadout }),
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          res.status == 429
            ? t("tooMany")
            : t("refused", { reason: body.error || res.status }),
        );
      } else {
        setEntered(body);
        onEntered?.();
      }
    } catch {
      setError(t("refused", { reason: "network" }));
    }
    setSending(false);
  }

  const open = event.status == "open";
  return (
    <div className={styles.play}>
      <div className={styles.buttons}>
        <Button style="primary" onClick={play} disabled={!loadout}>
          {logs ? t("playAgain") : t("play")}
        </Button>
      </div>
      {!open && <p className={styles.hint}>{t(`practice.${event.status}`)}</p>}
      {played && (
        <div className={styles.result}>
          <p className={styles.score}>
            {t("yourScore", { score: played.score.toLocaleString("en-US") })}
          </p>
          {open &&
            !entered &&
            (sessionStatus == "authenticated" ? (
              <Button style="blue" onClick={enter} disabled={sending}>
                {t("enter")}
              </Button>
            ) : (
              <Button style="blue" onClick={() => signIn("discord")}>
                {t("signInToEnter")}
              </Button>
            ))}
          {entered && (
            <p>
              {entered.improved
                ? t("enteredBest", { score: entered.score.toLocaleString("en-US") })
                : t("enteredNotBest", {
                    score: entered.score.toLocaleString("en-US"),
                    best: entered.best.toLocaleString("en-US"),
                  })}
            </p>
          )}
        </div>
      )}
      {error && <p className={styles.error}>{error}</p>}
      {logs && (
        <ManualPlay
          logs={logs}
          pendingDecision={pending}
          onDecision={decide}
          idolId={idolId}
          topHref="#event_top"
        />
      )}
    </div>
  );
}

export default memo(EventPlay);
