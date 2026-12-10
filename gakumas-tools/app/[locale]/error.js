"use client";
import { useEffect } from "react";
import { default as ErrorComponent } from "@/components/Error";
import { countUse } from "@/utils/countUse";

export default function Error({ retry }) {
  useEffect(() => countUse("errorPageShown"), []);
  return <ErrorComponent onRetry={retry} />;
}
