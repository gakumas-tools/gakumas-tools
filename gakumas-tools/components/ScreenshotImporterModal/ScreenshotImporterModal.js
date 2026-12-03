"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { FaRegPaste } from "react-icons/fa6";
import Button from "@/components/Button";
import Loader from "@/components/Loader";
import Modal from "@/components/Modal";
import styles from "./ScreenshotImporterModal.module.scss";

// importFn takes the chosen file, or with maxFiles > 1 an array of up to
// maxFiles of them. A screenshot can also be pasted (Ctrl+V / ⌘V anywhere
// while the modal is open) or read with the clipboard button.
// Paste and clipboard reading ported from unoeins/gakumas-tools.
function ScreenshotImporterModal({
  translationNamespace,
  importFn,
  onSuccess,
  maxFiles = 1,
}) {
  const t = useTranslations(translationNamespace);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  // The paste listener reads this rather than re-subscribing on each change.
  const loadingRef = useRef(false);

  const importFiles = useCallback(
    async (allFiles) => {
      const files = allFiles.filter(Boolean).slice(0, maxFiles);
      if (!files.length || loadingRef.current) return;
      loadingRef.current = true;
      setLoading(true);
      setError(null);
      try {
        const result = await importFn(maxFiles > 1 ? files : files[0]);
        onSuccess(result);
      } catch (err) {
        console.error(err);
        setError(err.message || String(err));
      } finally {
        loadingRef.current = false;
        setLoading(false);
      }
    },
    [importFn, onSuccess, maxFiles],
  );

  const handleFile = useCallback(
    (e) => {
      const files = [...e.target.files];
      // Clear the input so choosing the same file again (to retry) fires
      // another change.
      e.target.value = "";
      importFiles(files);
    },
    [importFiles],
  );

  const readFromClipboard = useCallback(async () => {
    let files;
    try {
      const items = await navigator.clipboard.read();
      files = await Promise.all(
        items
          .map((item) => {
            const type = item.types.find((type) => type.startsWith("image/"));
            return type ? item.getType(type) : null;
          })
          .filter(Boolean),
      );
    } catch (err) {
      // Denied, or a browser without clipboard reading.
      console.error(err);
      setError(t("clipboardError"));
      return;
    }
    if (!files.length) {
      setError(t("noImageInClipboard"));
      return;
    }
    importFiles(files);
  }, [importFiles, t]);

  useEffect(() => {
    const handlePaste = (e) => {
      if (loadingRef.current) return;
      const files = [...(e.clipboardData?.items || [])]
        .filter((item) => item.kind === "file" && item.type.startsWith("image/"))
        .map((item) => item.getAsFile());
      if (!files.some(Boolean)) {
        setError(t("noImageInClipboard"));
        return;
      }
      e.preventDefault();
      importFiles(files);
    };
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [importFiles, t]);

  return (
    // Closing mid-import would let the result land on whatever is open next.
    <Modal dismissable={!loading}>
      <h3>{t("title")}</h3>
      <p className={styles.instructions}>{t("instructions")}</p>

      <input
        className={styles.file}
        type="file"
        accept="image/*"
        multiple={maxFiles > 1}
        onChange={handleFile}
        disabled={loading}
      />

      <div className={styles.paste}>
        <Button
          style="blue-secondary"
          size="sm"
          onClick={readFromClipboard}
          disabled={loading}
        >
          <FaRegPaste />
          {t("readFromClipboard")}
        </Button>
        <span className={styles.pasteHint}>{t("pasteHint")}</span>
      </div>

      <div className={styles.feedback} aria-live="polite">
        {loading && (
          <div className={styles.status}>
            <Loader />
            {t("processing")}
          </div>
        )}
        {error && (
          <div className={styles.error}>
            {t("error")}: {error}
          </div>
        )}
      </div>
    </Modal>
  );
}

export default ScreenshotImporterModal;
