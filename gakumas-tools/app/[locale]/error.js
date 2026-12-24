"use client";
import { useEffect } from "react";
import { default as ErrorComponent } from "@/components/Error";
import { reloadForChunk } from "@/utils/chunkReload";
import { countUse } from "@/utils/countUse";
import { sendCrashReport } from "@/utils/crashReport";
import { errorPageEvents } from "@/utils/featureUse";

export default function Error({ error, retry }) {
  useEffect(() => {
    errorPageEvents(window.location.pathname, error).forEach(countUse);
    if (!reloadForChunk(error)) sendCrashReport(error);
  }, [error]);
  return <ErrorComponent onRetry={retry} />;
}
