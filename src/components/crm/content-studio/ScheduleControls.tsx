"use client";

import { CalendarClock } from "lucide-react";
import { useUpdateContentCarousel } from "@/lib/hooks/crm/use-content-carousel";
import type {
  ContentCarousel,
  UpdateContentCarouselPayload,
} from "@/lib/services/crm/content-carousel.service";

const STATUSES = ["draft", "ready", "scheduled", "posted", "archived"] as const;
const PLATFORMS: Array<[string, string]> = [
  ["", "— none —"],
  ["instagram", "Instagram"],
  ["linkedin", "LinkedIn"],
  ["both", "Both"],
];

export function ScheduleControls({ carousel }: { carousel: ContentCarousel }) {
  const update = useUpdateContentCarousel(carousel.id);
  const save = (patch: UpdateContentCarouselPayload) => update.mutate(patch);
  const postDateVal = carousel.postDate ? carousel.postDate.slice(0, 10) : "";

  const onDate = (v: string) => {
    const patch: UpdateContentCarouselPayload = { postDate: v || null };
    // first time a date is set, advance a still-draft/ready carousel to scheduled
    if (v && (carousel.status === "draft" || carousel.status === "ready")) {
      patch.status = "scheduled";
    }
    save(patch);
  };

  return (
    <div className="border border-base-300 rounded-lg p-4 bg-base-100 space-y-3 max-w-lg">
      <h3 className="text-sm font-semibold flex items-center gap-2">
        <CalendarClock size={16} className="text-primary" /> Schedule
        {update.isPending && <span className="text-xs text-neutral font-normal">saving…</span>}
      </h3>
      <div className="grid grid-cols-2 gap-x-4 gap-y-3">
        <label className="text-xs text-neutral">
          Post date
          <input
            type="date"
            value={postDateVal}
            onChange={(e) => onDate(e.target.value)}
            className="input input-sm input-bordered w-full mt-1 text-base-content"
          />
        </label>
        <label className="text-xs text-neutral">
          Status
          <select
            value={carousel.status}
            onChange={(e) => save({ status: e.target.value as UpdateContentCarouselPayload["status"] })}
            className="select select-sm select-bordered w-full mt-1 text-base-content"
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs text-neutral">
          Platform
          <select
            value={carousel.platform ?? ""}
            onChange={(e) =>
              save({ platform: (e.target.value || null) as UpdateContentCarouselPayload["platform"] })
            }
            className="select select-sm select-bordered w-full mt-1 text-base-content"
          >
            {PLATFORMS.map(([v, label]) => (
              <option key={v} value={v}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm self-end pb-1.5">
          <input
            type="checkbox"
            checked={carousel.scheduledOnPlatform}
            onChange={(e) => save({ scheduledOnPlatform: e.target.checked })}
            className="checkbox checkbox-sm checkbox-primary"
          />
          Scheduled on platform
        </label>
      </div>
    </div>
  );
}
