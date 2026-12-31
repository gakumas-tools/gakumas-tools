"use client";
import { installTranslateGuard } from "@/utils/translateGuard";

// Installs as soon as the client bundle loads, before React's first update.
if (typeof window !== "undefined" && typeof Node !== "undefined") {
  installTranslateGuard(Node.prototype);
}

export default function TranslateGuard() {
  return null;
}
