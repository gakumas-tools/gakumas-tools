"use client";
import { memo, useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { signIn, useSession } from "next-auth/react";
import Button from "@/components/Button";
import Modal from "@/components/Modal";
import { countUse } from "@/utils/countUse";
import { MAX_CONTEXT_BYTES, MAX_TEXT_LENGTH } from "@/utils/problemReports";
import styles from "./ProblemReportModal.module.scss";

// What the page adds, as much of it as the server keeps.
function fitContext(context) {
  if (!context) return null;
  if (JSON.stringify(context).length <= MAX_CONTEXT_BYTES) return context;
  if (context.loadout) {
    const loadout = { loadout: context.loadout };
    if (JSON.stringify(loadout).length <= MAX_CONTEXT_BYTES) return loadout;
  }
  return null;
}

// Tells us of a problem, or of something a player would like. Signed in,
// the report carries the player's name so it can be credited; signed out,
// it's sent without one. `context` is what the page adds, such as the
// simulator's loadout.
function ProblemReportModal({ context, onClose }) {
  const t = useTranslations("ProblemReport");
  const locale = useLocale();
  const { data: session, status } = useSession();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    countUse("feedbackOpened");
  }, []);

  const send = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/problem-report", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          text,
          url: window.location.pathname + window.location.search,
          locale,
          context: fitContext(context),
        }),
      });
      if (res.status == 429) {
        const { wait } = await res.json();
        setError(
          wait == null
            ? t("full")
            : t("wait", { minutes: Math.max(1, Math.ceil(wait / 60_000)) }),
        );
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      countUse("feedbackSent");
      setSent(true);
    } catch (e) {
      console.error(e);
      setError(t("failed"));
    } finally {
      setBusy(false);
    }
  }, [text, locale, context, t]);

  const signedIn = status == "authenticated";
  let content;
  if (status == "loading") {
    content = null;
  } else if (sent) {
    content = (
      <>
        <p className={styles.help}>{t("thanks")}</p>
        <Button fill onClick={onClose}>
          {t("close")}
        </Button>
      </>
    );
  } else {
    content = (
      <>
        <p className={styles.help}>{t("help")}</p>
        <textarea
          className={styles.text}
          value={text}
          maxLength={MAX_TEXT_LENGTH}
          placeholder={t("placeholder")}
          aria-label={t("title")}
          onChange={(e) => setText(e.target.value)}
        />
        <p className={styles.help}>
          {signedIn
            ? t(context ? "attachedLoadout" : "attached", {
                name: session.user.name || "",
              })
            : t(context ? "attachedLoadoutAnonymous" : "attachedAnonymous")}
        </p>
        <div className={styles.actionRow}>
          <Button
            style="primary"
            fill
            disabled={busy || !text.trim()}
            onClick={send}
          >
            {t("send")}
          </Button>
        </div>
        {!signedIn && (
          <div className={styles.credit}>
            <p className={styles.help}>{t("creditHelp")}</p>
            <Button
              size="sm"
              onClick={() => {
                countUse("feedbackSignIn");
                signIn("discord");
              }}
            >
              {t("signIn")}
            </Button>
          </div>
        )}
      </>
    );
  }

  return (
    <Modal onClose={onClose} size="small">
      <h3>{t("title")}</h3>
      {content}
      {error && <p className={styles.error}>{error}</p>}
    </Modal>
  );
}

export default memo(ProblemReportModal);
