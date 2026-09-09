// Content Studio — caption and hashtag rules. Limits and text helpers ONLY; no
// visual values, no network calls.
//
// Both platforms count the hashtag block against the caption limit, so every
// counter in the UI measures the COMPOSED text (caption + blank line +
// hashtags), never the caption box on its own.

import type { ContentCarousel } from "@/lib/services/crm/content-carousel.service";

export const CAPTION_PLATFORMS = [
  { key: "instagram", label: "Instagram", captionMax: 2200, hashtagMax: 30 },
  { key: "linkedin", label: "LinkedIn", captionMax: 3000, hashtagMax: 30 },
] as const;

export type CaptionPlatform = (typeof CAPTION_PLATFORMS)[number]["key"];

export interface CaptionLimits {
  captionMax: number;
  hashtagMax: number;
  // Which platform the limits came from, for the counter label.
  label: string;
}

// A carousel going to both platforms has to satisfy the tighter of the two.
export function captionLimitsFor(platform: string | null): CaptionLimits {
  const targets = CAPTION_PLATFORMS.filter(
    (p) => !platform || platform === "both" || platform === p.key
  );
  const pool = targets.length ? targets : CAPTION_PLATFORMS;
  const tightest = pool.reduce((a, b) => (b.captionMax < a.captionMax ? b : a));
  return {
    captionMax: tightest.captionMax,
    hashtagMax: Math.min(...pool.map((p) => p.hashtagMax)),
    label: tightest.label,
  };
}

// Hashtags are stored bare: lowercase, no leading #, no separators. The # is
// added at render and at compose time only.
export function toHashtag(raw: string): string {
  return raw
    .replace(/^#+/, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

export function composeCaption(caption: string, hashtags: string[]): string {
  const body = caption.trim();
  const tags = hashtags.map((t) => `#${t}`).join(" ");
  return [body, tags].filter(Boolean).join("\n\n");
}

export function composedLength(caption: string, hashtags: string[]): number {
  return composeCaption(caption, hashtags).length;
}

// ── Suggestions, sourced from the content-identity vocabulary element ───────
// The vocabulary element governs how the brand writes, so its preferred terms
// and named frameworks are the honest source for suggested tags, and its
// banned terms are the list a hashtag must not come from.

export interface VocabularyContent {
  preferredTerms?: Array<{ term?: string; useInstead?: string }>;
  bannedTerms?: string[];
  frameworks?: Array<{ name?: string; group?: string }>;
}

// Framework names carry a parenthetical gloss ("Three Gates (own-product
// readiness)"); only the name itself makes a usable tag.
const beforeParen = (s: string): string => s.split("(")[0];

const ARCHETYPE_HASHTAGS: Record<string, string[]> = {
  engine: ["operatingengine", "shopfloor"],
  market: ["marketaccess", "exportreadiness"],
  moat: ["moat", "toolroom"],
  growth: ["ownproduct", "margins"],
  workflow: ["workflow", "quotation"],
};

const BASE_HASHTAGS = ["hiddenchampions", "manufacturingindia"];

export function bannedHashtags(vocabulary: VocabularyContent | null): string[] {
  return (vocabulary?.bannedTerms ?? []).map(toHashtag).filter(Boolean);
}

export function suggestHashtags(
  carousel: ContentCarousel,
  vocabulary: VocabularyContent | null,
  chosen: string[]
): string[] {
  const banned = new Set(bannedHashtags(vocabulary));
  const taken = new Set(chosen);

  const raw = [
    ...(ARCHETYPE_HASHTAGS[carousel.archetype] ?? []),
    ...(carousel.segment ? [carousel.segment] : []),
    ...(vocabulary?.preferredTerms ?? []).map((t) => t.term ?? ""),
    ...(vocabulary?.frameworks ?? []).map((f) => beforeParen(f.name ?? "")),
    ...BASE_HASHTAGS,
  ];

  const out: string[] = [];
  for (const item of raw) {
    const tag = toHashtag(item);
    if (!tag || tag.length < 3) continue;
    if (banned.has(tag) || taken.has(tag) || out.includes(tag)) continue;
    out.push(tag);
  }
  return out;
}
