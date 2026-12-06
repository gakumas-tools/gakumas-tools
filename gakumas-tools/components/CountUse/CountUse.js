"use client";
import { useEffect } from "react";
import { countUse } from "@/utils/countUse";

// For server pages: counts `event` once when the page is shown.
export function CountOnView({ event }) {
  useEffect(() => countUse(event), [event]);
  return null;
}

// For server pages: counts `event` when anything inside is clicked. Adds no
// box of its own (display: contents), so the layout is unchanged.
export function CountOnClick({ event, children }) {
  return (
    <div style={{ display: "contents" }} onClickCapture={() => countUse(event)}>
      {children}
    </div>
  );
}
