"use client";
import { useState } from "react";

export function WorkSummaryCell({ summary }: { summary: string | null | undefined }) {
  const [expanded, setExpanded] = useState(false);
  if (!summary) return <span className="summary-empty">—</span>;
  if (summary.length <= 80 || expanded) {
    return <button className="summary-cell expanded" onClick={() => setExpanded(false)} title="Collapse">{summary}</button>;
  }
  return <button className="summary-cell" onClick={() => setExpanded(true)} title="Click to expand">{summary.slice(0, 80)}&hellip;</button>;
}
