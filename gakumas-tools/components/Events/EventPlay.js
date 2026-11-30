"use client";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { signIn, useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import {
  IdolConfig,
  IdolStageConfig,
  StageConfig,
  StageEngine,
  StagePlayer,
  STRATEGIES,
  resetRand,
} from "gakumas-engine";
import Button from "@/components/Button";
import ManualPlay from "@/components/Simulator/ManualPlay";
import { recordingCallback } from "@/utils/eventReplay";
import styles from "./Events.module.scss";

// Plays an event by hand on its seed with `loadout`, as the site will
// replay it, and enters the answers given (with the loadout, if the event
// takes the player's own: sendLoadout). Without a loadout there's no play. The score shown here is the one the site's
// replay reaches, since both play the same answers on the same seed.
function EventPlay({ event, loadout, sendLoadout = false, onEntered }) {
  const t = useTranslations("Events");
  const { status: sessionStatus } = useSession();
  const [logs, setLogs] = useState(null);
  const [pending, setPending] = useState(null);
  const [played, setPlayed] = useState(null);
  const [entered, setEntered] = useState(null);
  const [error, setError] = useState(null);
  const [sending, setSending] = useState(false);
  const resolveRef = useRef(null);
  const abortRef = useRef(null);

  const config = useMemo(
    () =>
      loadout &&
      new IdolStageConfig(
        new IdolConfig(loadout),
        new StageConfig(event.stage),
        false,
      ),
    [event, loadout],
  );

  useEffect(() => () => abortRef.current?.abort(), []);

  async function play() {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setPlayed(null);
    setEntered(null);
    setError(null);
    setPending(null);

    const engine = new StageEngine(config, null);
    const answers = [];
    const ask = (decision) => {
      const current = engine.logger.getLogs(decision.state);
      current[current.length - 1] = {
        ...current[current.length - 1],
        isPending: true,
      };
      setLogs(current);
      return new Promise((resolve, reject) => {
        // Setting the hand or values isn't offered: the draws are the event's.
        setPending({ ...decision, fixedDraws: true });
        resolveRef.current = resolve;
        controller.signal.addEventListener(
          "abort",
          () => reject(controller.signal.reason),
          { once: true },
        );
      });
    };
    const strategy = new STRATEGIES.ManualStrategy(
      engine,
      recordingCallback(ask, answers),
    );
    engine.strategy = strategy;
    resetRand(event.seed);
    try {
      const result = await new StagePlayer(engine, strategy).play();
      setLogs(result.logs);
      setPending(null);
      setPlayed({ score: result.score, answers, loadout });
    } catch (err) {
      if (controller.signal.aborted) return;
      console.error(err);
      setPending(null);
      setError(t("playFailed"));
    }
  }

  const decide = useCallback((value) => {
    if (resolveRef.current) {
      const resolve = resolveRef.current;
      resolveRef.current = null;
      setPending(null);
      resolve(value);
    }
  }, []);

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
        <Button style="primary" onClick={play} disabled={!config}>
          {logs ? t("playAgain") : t("play")}
        </Button>
      </div>
      {!open && <p className={styles.hint}>{t(`practice.${event.status}`)}</p>}
      {played && (
        <div className={styles.result}>
          <p className={styles.score}>
            {t("yourScore", { score: played.score.toLocaleString() })}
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
                ? t("enteredBest", { score: entered.score.toLocaleString() })
                : t("enteredNotBest", {
                    score: entered.score.toLocaleString(),
                    best: entered.best.toLocaleString(),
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
          idolId={config?.idol.idolId}
          topHref="#event_top"
        />
      )}
    </div>
  );
}

export default memo(EventPlay);
