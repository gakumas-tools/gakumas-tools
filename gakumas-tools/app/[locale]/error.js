"use client";
import { useEffect } from "react";
import { default as ErrorComponent } from "@/components/Error";
import { reloadForChunk } from "@/utils/chunkReload";
import { countUse } from "@/utils/countUse";
import { errorPageEvents } from "@/utils/featureUse";

export default function Error({ error, retry }) {
  useEffect(() => {
    errorPageEvents(window.location.pathname, error).forEach(countUse);
    reloadForChunk(error);
  }, [error]);
  return <ErrorComponent onRetry={retry} />;
}
