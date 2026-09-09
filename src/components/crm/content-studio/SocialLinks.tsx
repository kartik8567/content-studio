"use client";

import { useState } from "react";
import { ExternalLink, Instagram, Link2, Linkedin, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useUpdateContentCarousel } from "@/lib/hooks/crm/use-content-carousel";
import type {
  ContentCarousel,
  UpdateContentCarouselPayload,
} from "@/lib/services/crm/content-carousel.service";
import {
  SOCIAL_PLATFORMS,
  isTargeted,
  normalisePostUrl,
  postUrlFor,
  validatePostUrl,
  type SocialPlatform,
} from "@/lib/content-studio/social";

const PLATFORM_ICON: Record<SocialPlatform, LucideIcon> = {
  instagram: Instagram,
  linkedin: Linkedin,
};

const patchFor = (
  platform: SocialPlatform,
  url: string | null
): UpdateContentCarouselPayload =>
  platform === "instagram" ? { postUrlIg: url } : { postUrlLi: url };

export function SocialLinks({ carousel }: { carousel: ContentCarousel }) {
  const update = useUpdateContentCarousel(carousel.id);

  const [drafts, setDrafts] = useState<Record<SocialPlatform, string>>({
    instagram: carousel.postUrlIg ?? "",
    linkedin: carousel.postUrlLi ?? "",
  });
  const [errors, setErrors] = useState<Record<SocialPlatform, string | null>>({
    instagram: null,
    linkedin: null,
  });

  const setDraft = (key: SocialPlatform, value: string) =>
    setDrafts((d) => ({ ...d, [key]: value }));
  const setError = (key: SocialPlatform, value: string | null) =>
    setErrors((e) => ({ ...e, [key]: value }));

  const save = (key: SocialPlatform) => {
    const url = normalisePostUrl(drafts[key]);
    const problem = url ? validatePostUrl(key, url) : null;
    if (problem) {
      setError(key, problem);
      return;
    }
    setError(key, null);
    setDraft(key, url ?? "");
    if (url === postUrlFor(carousel, key)) return;

    const patch = patchFor(key, url);
    // A live permalink is the proof the post went out, so a still-scheduled
    // carousel advances to posted — the same move ScheduleControls makes when
    // a post date first lands on a draft.
    if (url && carousel.status === "scheduled") patch.status = "posted";
    update.mutate(patch);
  };

  const clear = (key: SocialPlatform) => {
    setDraft(key, "");
    setError(key, null);
    if (!postUrlFor(carousel, key)) return;
    update.mutate(patchFor(key, null));
  };

  return (
    <div className="border border-base-300 rounded-lg p-4 bg-base-100 space-y-3 max-w-lg">
      <h3 className="text-sm font-semibold flex items-center gap-2">
        <Link2 size={16} className="text-primary" /> Post links
        {update.isPending && <span className="text-xs text-neutral font-normal">saving…</span>}
      </h3>
      <p className="text-xs text-neutral">
        Paste the post URL once it is live. The platform icon opens it in a new tab.
      </p>

      <div className="space-y-3">
        {SOCIAL_PLATFORMS.map((p) => {
          const Icon = PLATFORM_ICON[p.key];
          const saved = postUrlFor(carousel, p.key);
          const problem = errors[p.key];
          const offTarget = !!saved && !isTargeted(carousel, p.key);
          return (
            <div key={p.key} className="space-y-1">
              <div className="flex items-center gap-2">
                {saved ? (
                  <a
                    href={saved}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-sm btn-outline btn-primary gap-1.5 shrink-0"
                    title={`Open on ${p.label}`}
                    aria-label={`Open on ${p.label}`}
                  >
                    <Icon size={15} />
                    <ExternalLink size={12} />
                  </a>
                ) : (
                  <button
                    type="button"
                    className="btn btn-sm btn-outline gap-1.5 shrink-0"
                    disabled
                    title={`No ${p.label} link yet`}
                    aria-label={`No ${p.label} link yet`}
                  >
                    <Icon size={15} />
                    <ExternalLink size={12} />
                  </button>
                )}

                <input
                  type="url"
                  value={drafts[p.key]}
                  placeholder={`${p.label} post URL`}
                  aria-label={`${p.label} post URL`}
                  onChange={(e) => setDraft(p.key, e.target.value)}
                  onBlur={() => save(p.key)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      e.currentTarget.blur();
                    }
                  }}
                  className={`input input-sm input-bordered grow ${problem ? "input-error" : ""}`}
                />

                {saved && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm btn-square shrink-0"
                    title={`Clear the ${p.label} link`}
                    aria-label={`Clear the ${p.label} link`}
                    disabled={update.isPending}
                    onClick={() => clear(p.key)}
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              {problem && <p className="text-xs text-error">{problem}</p>}
              {offTarget && !problem && (
                <p className="text-xs text-warning">
                  This carousel is set to {carousel.platform}. Change the platform or clear the
                  link.
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
