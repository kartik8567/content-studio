// Content Studio — publish readiness. Pure rules over a carousel's own fields;
// no visual values, no network calls, nothing stored.
//
// Readiness is DERIVED, never persisted. A stored score goes stale the moment
// any field it summarises changes, so every read re-evaluates. The rule set is
// a module-level constant here; per-org configuration is a REQUIRES BACKEND row
// in feature-carousel-readiness.md.
//
// The verdict is advisory. Nothing in the UI blocks a save, a status change or
// a post date because of it — it reports, the agent decides.

import type {
  ContentCarousel,
  ContentSlide,
  ContentSlideType,
} from "@/lib/services/crm/content-carousel.service";
import {
  bannedHashtags,
  captionLimitsFor,
  composeCaption,
  type VocabularyContent,
} from "@/lib/content-studio/caption";
import { SOCIAL_PLATFORMS, isTargeted, postUrlFor } from "@/lib/content-studio/social";

export type CheckLevel = "blocker" | "warning" | "pass";
export type ReadinessVerdict = "blocked" | "needs_work" | "ready";

export interface ReadinessCheck {
  /** Stable id — the handle a per-org policy would switch on. */
  id: string;
  label: string;
  level: CheckLevel;
  /** One sentence saying how to clear it; null on a pass. */
  detail: string | null;
}

export interface ReadinessReport {
  verdict: ReadinessVerdict;
  /** 0–100, weighted: a blocker costs more than a warning. */
  score: number;
  checks: ReadinessCheck[];
  blockers: number;
  warnings: number;
  passes: number;
}

// Weights for the score. A carousel with one blocker and nothing else wrong
// still reads well below one with three warnings — the ratio is the point.
const BLOCKER_WEIGHT = 3;
const WARNING_WEIGHT = 1;

/** Longest headline each slide type holds before it overflows its box.
 *
 *  Per type, not one number: the template sizes headlines by slot — a cover
 *  runs at 39–44px (`.display`), a point at 26–29px, a reflect at 27–30px, a
 *  cta at 29px — so the same character count overflows a cover long before it
 *  troubles a reflect. Budgets are read off those sizes and sanity-checked
 *  against the authored fixtures, which sit comfortably inside each one.
 *  `stat`, `figs`, `steps` and `end` carry a short label rather than a
 *  headline and take the default. See open question 4 in the spec. */
export const HEADLINE_MAX: Partial<Record<ContentSlideType, number>> = {
  cover: 58,
  point: 72,
  reflect: 100,
  cta: 66,
};

export const HEADLINE_MAX_DEFAULT = 72;

export const headlineBudget = (type: ContentSlideType): number =>
  HEADLINE_MAX[type] ?? HEADLINE_MAX_DEFAULT;

/** Below this a carousel is a fragment, not a post. */
export const MIN_SLIDES = 3;

/** Statuses at which the content itself is considered committed, so thin copy
 *  stops being a work-in-progress and starts being a defect. */
const COMMITTED_STATUSES = ["ready", "scheduled", "posted"];

const DAY_MS = 86_400_000;

const isCommitted = (c: ContentCarousel): boolean => COMMITTED_STATUSES.includes(c.status);

const slidesOf = (c: ContentCarousel): ContentSlide[] => c.slides?.slides ?? [];

/** A stat slide claims a number; a number with no source is an unsourced claim. */
const isUnsourced = (s: ContentSlide): boolean => s.type === "stat" && !s.source;

const pass = (id: string, label: string): ReadinessCheck => ({
  id,
  label,
  level: "pass",
  detail: null,
});

const fail = (
  id: string,
  label: string,
  level: Exclude<CheckLevel, "pass">,
  detail: string
): ReadinessCheck => ({ id, label, level, detail });

// ── The rule set ────────────────────────────────────────────────────────────
// Every rule returns exactly one check, so the list length is stable across
// carousels and "8 passing checks" means the same thing on every record.

function checkSlideCount(c: ContentCarousel): ReadinessCheck {
  const n = slidesOf(c).length;
  if (n === 0) {
    return fail("slides_present", "Slides", "blocker", "This carousel has no slides. Re-import it from the CSV.");
  }
  if (n < MIN_SLIDES) {
    return fail(
      "slides_present",
      "Slides",
      "blocker",
      `Only ${n} slide${n === 1 ? "" : "s"}. A carousel needs at least ${MIN_SLIDES}.`
    );
  }
  return pass("slides_present", `${n} slides`);
}

function checkCover(c: ContentCarousel): ReadinessCheck {
  const slides = slidesOf(c);
  const cover = slides.find((s) => s.type === "cover");
  if (!cover) {
    return fail("cover_slide", "Cover slide", "blocker", "No cover slide — the library thumbnail and the first frame both come from it.");
  }
  if (!cover.headline) {
    return fail("cover_slide", "Cover slide", "blocker", "The cover slide has no headline.");
  }
  return pass("cover_slide", "Cover slide has a headline");
}

function checkClosing(c: ContentCarousel): ReadinessCheck {
  const slides = slidesOf(c);
  const closes = slides.some((s) => s.type === "cta" || s.type === "end");
  if (!closes) {
    return fail("closing_slide", "Closing slide", "warning", "No CTA or end slide — the carousel stops without asking for anything.");
  }
  return pass("closing_slide", "Closes on a CTA or end slide");
}

function checkHeadlineLength(c: ContentCarousel): ReadinessCheck {
  const over = slidesOf(c).filter((s) => (s.headline?.length ?? 0) > headlineBudget(s.type));
  if (over.length) {
    const where = over.map((s) => `${s.no} (${s.type}, over ${headlineBudget(s.type)})`).join("; ");
    return fail(
      "headline_length",
      "Headline length",
      "warning",
      `Slide ${where} ${over.length === 1 ? "has a headline" : "have headlines"} long enough to overflow the template.`
    );
  }
  return pass("headline_length", "Headlines fit the template");
}

function checkSources(c: ContentCarousel): ReadinessCheck {
  const unsourced = slidesOf(c).filter(isUnsourced);
  if (unsourced.length) {
    const where = unsourced.map((s) => s.no).join(", ");
    return fail(
      "stat_sources",
      "Stat sources",
      "warning",
      `Slide ${where} shows a number with no source line.`
    );
  }
  return pass("stat_sources", "Every stat carries a source");
}

function checkCaption(c: ContentCarousel): ReadinessCheck {
  const caption = (c.caption ?? "").trim();
  if (!caption) {
    return isCommitted(c)
      ? fail("caption_present", "Caption", "blocker", `A carousel at "${c.status}" ships with its caption. Write it in the Caption card.`)
      : fail("caption_present", "Caption", "warning", "No caption yet. It is needed before this can go to ready.");
  }
  return pass("caption_present", "Caption written");
}

function checkCaptionLength(c: ContentCarousel): ReadinessCheck {
  const limits = captionLimitsFor(c.platform);
  const length = composeCaption(c.caption ?? "", c.hashtags ?? []).length;
  if (length > limits.captionMax) {
    return fail(
      "caption_length",
      "Caption length",
      "blocker",
      `${length.toLocaleString()} characters with the hashtags, over the ${limits.label} limit of ${limits.captionMax.toLocaleString()}.`
    );
  }
  return pass("caption_length", `Caption fits the ${limits.label} limit`);
}

function checkHashtags(c: ContentCarousel): ReadinessCheck {
  const tags = c.hashtags ?? [];
  const limits = captionLimitsFor(c.platform);
  if (tags.length > limits.hashtagMax) {
    return fail("hashtags_present", "Hashtags", "blocker", `${tags.length} hashtags, over the limit of ${limits.hashtagMax}.`);
  }
  if (!tags.length) {
    return fail("hashtags_present", "Hashtags", "warning", "No hashtags. The Caption card suggests some from the content identity.");
  }
  return pass("hashtags_present", `${tags.length} hashtags`);
}

function checkBannedTerms(c: ContentCarousel, vocabulary: VocabularyContent | null): ReadinessCheck {
  const banned = new Set(bannedHashtags(vocabulary));
  const hits = (c.hashtags ?? []).filter((t) => banned.has(t));
  if (hits.length) {
    return fail(
      "banned_terms",
      "Banned terms",
      "blocker",
      `${hits.map((t) => `#${t}`).join(", ")} ${hits.length === 1 ? "is a banned term" : "are banned terms"} in the content identity.`
    );
  }
  return pass("banned_terms", "No banned terms");
}

function checkPlatform(c: ContentCarousel): ReadinessCheck {
  if (!c.platform) {
    return isCommitted(c)
      ? fail("platform_set", "Platform", "blocker", "No platform chosen, so nobody knows where this goes.")
      : fail("platform_set", "Platform", "warning", "No platform chosen yet.");
  }
  return pass("platform_set", `Going to ${c.platform}`);
}

function checkPostDate(c: ContentCarousel): ReadinessCheck {
  if (!c.postDate) {
    return c.status === "scheduled"
      ? fail("post_date", "Post date", "blocker", 'Status is "scheduled" with no date on the calendar.')
      : fail("post_date", "Post date", "warning", "No post date, so this does not appear on the schedule.");
  }
  // Compare calendar day to calendar day, not instant to instant: a post dated
  // today is on time all day, and one dated yesterday is "1 day", not "0 days"
  // because the stored timestamp happens to be inside the last 24 hours.
  const dueDate = new Date(c.postDate);
  const due = new Date(dueDate.getFullYear(), dueDate.getMonth(), dueDate.getDate()).getTime();
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (c.status === "scheduled" && due < startOfToday) {
    const daysLate = Math.round((startOfToday - due) / DAY_MS);
    return fail(
      "post_date",
      "Post date",
      "blocker",
      `Dated ${c.postDate.slice(0, 10)}, ${daysLate} day${daysLate === 1 ? "" : "s"} ago, and still marked scheduled.`
    );
  }
  return pass("post_date", `Dated ${c.postDate.slice(0, 10)}`);
}

function checkPostLinks(c: ContentCarousel): ReadinessCheck {
  if (c.status !== "posted") {
    return pass("post_links", "Post links not due yet");
  }
  const missing = SOCIAL_PLATFORMS.filter(
    (p) => isTargeted(c, p.key) && !postUrlFor(c, p.key)
  );
  // "both"/unset targets every platform; a single-platform carousel only owes
  // the one link.
  if (missing.length === SOCIAL_PLATFORMS.length && !c.platform) {
    return fail("post_links", "Post links", "warning", "Marked posted with no permalink saved, and no platform to say where.");
  }
  if (missing.length) {
    return fail(
      "post_links",
      "Post links",
      "warning",
      `Marked posted but the ${missing.map((p) => p.label).join(" and ")} link ${missing.length === 1 ? "is" : "are"} missing.`
    );
  }
  return pass("post_links", "Permalinks saved");
}

function checkSegment(c: ContentCarousel): ReadinessCheck {
  if (!c.segment) {
    return fail("segment_set", "Segment", "warning", "No segment, so this cannot be reported on by audience.");
  }
  return pass("segment_set", `Segment: ${c.segment}`);
}

function checkStyling(c: ContentCarousel): ReadinessCheck {
  if (!c.theme) {
    return fail("theme_set", "Palette", "warning", "Still on the default palette — pick one in the viewer.");
  }
  return pass("theme_set", `Palette: ${c.theme}`);
}

/**
 * Run every rule against a carousel. `vocabulary` is the content-identity
 * vocabulary element (the same one CaptionEditor reads); pass null when it has
 * not loaded and the banned-term check simply finds nothing.
 */
export function evaluateReadiness(
  carousel: ContentCarousel,
  vocabulary: VocabularyContent | null = null
): ReadinessReport {
  const checks: ReadinessCheck[] = [
    checkSlideCount(carousel),
    checkCover(carousel),
    checkClosing(carousel),
    checkHeadlineLength(carousel),
    checkSources(carousel),
    checkCaption(carousel),
    checkCaptionLength(carousel),
    checkHashtags(carousel),
    checkBannedTerms(carousel, vocabulary),
    checkPlatform(carousel),
    checkPostDate(carousel),
    checkPostLinks(carousel),
    checkSegment(carousel),
    checkStyling(carousel),
  ];

  const blockers = checks.filter((c) => c.level === "blocker").length;
  const warnings = checks.filter((c) => c.level === "warning").length;
  const passes = checks.filter((c) => c.level === "pass").length;

  const lost = blockers * BLOCKER_WEIGHT + warnings * WARNING_WEIGHT;
  const worst = checks.length * BLOCKER_WEIGHT;
  const score = Math.round(100 * (1 - lost / worst));

  const verdict: ReadinessVerdict = blockers > 0 ? "blocked" : warnings > 0 ? "needs_work" : "ready";

  return { verdict, score, checks, blockers, warnings, passes };
}

/** True when a carousel is worth surfacing in the "Needs attention" filter. */
export function needsAttention(report: ReadinessReport): boolean {
  return report.verdict !== "ready";
}

export const VERDICT_LABEL: Record<ReadinessVerdict, string> = {
  blocked: "Blocked",
  needs_work: "Needs work",
  ready: "Ready",
};

/** DaisyUI semantic badge classes — no colour values live here. */
export const VERDICT_BADGE: Record<ReadinessVerdict, string> = {
  blocked: "badge-error",
  needs_work: "badge-warning",
  ready: "badge-success",
};

export const VERDICT_TEXT: Record<ReadinessVerdict, string> = {
  blocked: "text-error",
  needs_work: "text-warning",
  ready: "text-success",
};

export const LEVEL_TEXT: Record<CheckLevel, string> = {
  blocker: "text-error",
  warning: "text-warning",
  pass: "text-success",
};

/** One-line summary for a card header. */
export function summarise(report: ReadinessReport): string {
  if (report.verdict === "ready") return "All checks pass";
  const parts: string[] = [];
  if (report.blockers) parts.push(`${report.blockers} blocker${report.blockers === 1 ? "" : "s"}`);
  if (report.warnings) parts.push(`${report.warnings} warning${report.warnings === 1 ? "" : "s"}`);
  return parts.join(" · ");
}
