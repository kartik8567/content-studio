// Content Studio — social post links. Platform tokens and URL rules ONLY; no
// visual values, no network calls. A carousel stores one permalink per
// platform, pasted by the agent once the post is live, so the CRM can jump
// straight to the published post instead of hunting for it.
//
// `key` matches the closed platform vocabulary (instagram | linkedin); `field`
// is the column on ContentCarousel that holds that platform's permalink.

import type { ContentCarousel } from "@/lib/services/crm/content-carousel.service";

export const SOCIAL_PLATFORMS = [
  {
    key: "instagram",
    label: "Instagram",
    field: "postUrlIg",
    hosts: ["instagram.com", "instagr.am"],
  },
  {
    key: "linkedin",
    label: "LinkedIn",
    field: "postUrlLi",
    hosts: ["linkedin.com", "lnkd.in"],
  },
] as const;

export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number]["key"];
export type SocialPlatformDef = (typeof SOCIAL_PLATFORMS)[number];

// Agents paste from a share sheet, so accept a bare host and force https.
// Returns null for an empty box, which is how a link is cleared.
export function normalisePostUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  return withScheme.replace(/^http:\/\//i, "https://");
}

// Returns a sentence to show under the field, or null when the URL is usable.
export function validatePostUrl(platform: SocialPlatform, url: string): string | null {
  const def = SOCIAL_PLATFORMS.find((p) => p.key === platform);
  if (!def) return "Unknown platform.";

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return "Enter a valid link.";
  }
  if (parsed.protocol !== "https:") return "The link must be https.";

  const host = parsed.hostname.toLowerCase();
  const onPlatform = def.hosts.some((h) => host === h || host.endsWith(`.${h}`));
  if (!onPlatform) return `That is not a ${def.label} link.`;
  if (parsed.pathname === "/" || parsed.pathname === "") {
    return `Link the post, not the ${def.label} home page.`;
  }
  return null;
}

export function postUrlFor(carousel: ContentCarousel, platform: SocialPlatform): string | null {
  return platform === "instagram" ? carousel.postUrlIg : carousel.postUrlLi;
}

// The platforms this carousel is meant to go out on. `both` and an unset
// platform both mean "either", so every row stays editable.
export function isTargeted(carousel: ContentCarousel, platform: SocialPlatform): boolean {
  if (!carousel.platform || carousel.platform === "both") return true;
  return carousel.platform === platform;
}

export function hasAnyPostUrl(carousel: ContentCarousel): boolean {
  return !!(carousel.postUrlIg || carousel.postUrlLi);
}
