"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, CircleAlert, CircleCheck, ShieldCheck, TriangleAlert } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useContentIdentityElement } from "@/lib/hooks/crm/use-crm";
import type { ContentCarousel } from "@/lib/services/crm/content-carousel.service";
import type { ContentIdentityRow } from "@/lib/services/crm/content-identity.service";
import type { VocabularyContent } from "@/lib/content-studio/caption";
import {
  LEVEL_TEXT,
  VERDICT_BADGE,
  VERDICT_LABEL,
  evaluateReadiness,
  summarise,
  type CheckLevel,
} from "@/lib/content-studio/readiness";

// Operator Growth Program — the offering the content identity is
// scoped to, matching CaptionEditor. The vocabulary element supplies the
// banned terms the readiness rules check against.
const IDENTITY_OFFERING_ID = 1;

const LEVEL_ICON: Record<CheckLevel, LucideIcon> = {
  blocker: CircleAlert,
  warning: TriangleAlert,
  pass: CircleCheck,
};

// Blockers first, then warnings, then passes — the reading order is the
// fixing order.
const LEVEL_ORDER: CheckLevel[] = ["blocker", "warning", "pass"];

export function ReadinessPanel({ carousel }: { carousel: ContentCarousel }) {
  const { data: identity } = useContentIdentityElement(IDENTITY_OFFERING_ID, "vocabulary");
  const vocabulary = ((identity as ContentIdentityRow | null | undefined)?.content ??
    null) as VocabularyContent | null;

  const report = useMemo(() => evaluateReadiness(carousel, vocabulary), [carousel, vocabulary]);
  const [showPasses, setShowPasses] = useState(false);

  const open = report.checks.filter((c) => c.level !== "pass");
  const passed = report.checks.filter((c) => c.level === "pass");
  const sorted = open
    .slice()
    .sort((a, b) => LEVEL_ORDER.indexOf(a.level) - LEVEL_ORDER.indexOf(b.level));

  return (
    <div className="border border-base-300 rounded-lg p-4 bg-base-100 space-y-3">
      <div className="flex items-center gap-2 flex-wrap">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <ShieldCheck size={16} className="text-primary" /> Readiness
        </h3>
        <span className="text-xs text-neutral">{summarise(report)}</span>
        <div className="ml-auto flex items-center gap-2">
          <span className="text-xs text-neutral">{report.score} / 100</span>
          <span className={`badge badge-sm ${VERDICT_BADGE[report.verdict]}`}>
            {VERDICT_LABEL[report.verdict]}
          </span>
        </div>
      </div>

      {sorted.length === 0 ? (
        <p className="text-sm text-neutral">
          Every check passes. This carousel is ready to go out.
        </p>
      ) : (
        <ul className="space-y-2">
          {sorted.map((check) => {
            const Icon = LEVEL_ICON[check.level];
            return (
              <li key={check.id} className="flex items-start gap-2">
                <Icon size={15} className={`${LEVEL_TEXT[check.level]} mt-0.5 shrink-0`} />
                <div>
                  <p className="text-sm font-medium">{check.label}</p>
                  {check.detail && <p className="text-xs text-neutral">{check.detail}</p>}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {passed.length > 0 && (
        <div>
          <button
            type="button"
            className="btn btn-ghost btn-xs gap-1"
            aria-expanded={showPasses}
            onClick={() => setShowPasses((v) => !v)}
          >
            {showPasses ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
            {showPasses ? "Hide" : "Show"} {passed.length} passing check
            {passed.length === 1 ? "" : "s"}
          </button>
          {showPasses && (
            <ul className="mt-2 space-y-1.5">
              {passed.map((check) => (
                <li key={check.id} className="flex items-start gap-2">
                  <CircleCheck size={14} className={`${LEVEL_TEXT.pass} mt-0.5 shrink-0`} />
                  <p className="text-xs text-neutral">{check.label}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <p className="text-xs text-neutral">
        Readiness is advisory — it never blocks a save, a status change or a post date.
      </p>
    </div>
  );
}
