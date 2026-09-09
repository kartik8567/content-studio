"use client";

import { CircleAlert, CircleCheck, TriangleAlert } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
  VERDICT_LABEL,
  VERDICT_TEXT,
  type ReadinessReport,
  type ReadinessVerdict,
} from "@/lib/content-studio/readiness";

const VERDICT_ICON: Record<ReadinessVerdict, LucideIcon> = {
  blocked: CircleAlert,
  needs_work: TriangleAlert,
  ready: CircleCheck,
};

/** The library-card verdict marker. Takes the report rather than the carousel
 *  so the grid evaluates once per row and reuses it for the filter. */
export function ReadinessDot({ report }: { report: ReadinessReport }) {
  const Icon = VERDICT_ICON[report.verdict];
  const label =
    report.verdict === "ready"
      ? VERDICT_LABEL.ready
      : `${VERDICT_LABEL[report.verdict]} — ${report.blockers} blocker${report.blockers === 1 ? "" : "s"}, ${report.warnings} warning${report.warnings === 1 ? "" : "s"}`;

  return (
    <span className="inline-flex items-center" title={label} aria-label={label}>
      <Icon size={13} className={VERDICT_TEXT[report.verdict]} />
    </span>
  );
}
