"use client";
import { useSyncExternalStore } from "react";

function getSnapshot() {
  if (typeof window !== "undefined") {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { /* fall through */ }
  }
  return "Asia/Jakarta";
}

export function TimezonePill() {
  const tz = useSyncExternalStore(() => () => {}, getSnapshot, () => "Asia/Jakarta");
  return <span className="timezone-pill">{tz}</span>;
}
