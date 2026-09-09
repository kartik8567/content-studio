"use client";

import { useState } from "react";
import { Copy, Trash2, X } from "lucide-react";
import type { UpdateContentCarouselPayload } from "@/lib/services/crm/content-carousel.service";

const STATUSES = ["draft", "ready", "scheduled", "posted", "archived"] as const;
const PLATFORMS: Array<[string, string]> = [
  ["instagram", "Instagram"],
  ["linkedin", "LinkedIn"],
  ["both", "Both"],
  ["__none__", "— none —"],
];

// The selects are one-shot commands, not bound fields: a selection of 12 rows
// has no single current value to show, so each returns to its placeholder after
// firing. `__none__` is the sentinel for "clear the platform", which a plain
// empty value cannot express in a control whose empty value is the placeholder.
const PLACEHOLDER = "";
const CLEAR_PLATFORM = "__none__";

interface BulkActionBarProps {
  count: number;
  total: number;
  pending: boolean;
  onSelectAll: () => void;
  onClear: () => void;
  onPatch: (patch: UpdateContentCarouselPayload) => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

export function BulkActionBar({
  count,
  total,
  pending,
  onSelectAll,
  onClear,
  onPatch,
  onDuplicate,
  onDelete,
}: BulkActionBarProps) {
  // The two selects snap back to their placeholder after firing; the date box
  // keeps what was applied, because "which date did I just set on these twelve"
  // is worth being able to read back.
  const [statusPick, setStatusPick] = useState<string>(PLACEHOLDER);
  const [platformPick, setPlatformPick] = useState<string>(PLACEHOLDER);
  const [datePick, setDatePick] = useState<string>(PLACEHOLDER);

  if (!count) return null;

  return (
    <div className="flex flex-wrap items-center gap-3 border border-primary/40 rounded-lg p-3 bg-base-200">
      <span className="text-sm font-medium">
        {count} selected
        {pending && <span className="text-xs text-neutral font-normal"> · saving…</span>}
      </span>

      <button
        type="button"
        className="btn btn-ghost btn-xs"
        disabled={count === total}
        onClick={onSelectAll}
      >
        Select all shown
      </button>
      <button type="button" className="btn btn-ghost btn-xs gap-1" onClick={onClear}>
        <X size={12} /> Clear
      </button>

      <div className="h-5 w-px bg-base-300" />

      <label className="text-xs text-neutral flex items-center gap-1.5">
        Status
        <select
          className="select select-xs select-bordered text-base-content"
          value={statusPick}
          disabled={pending}
          aria-label="Set status on the selected carousels"
          onChange={(e) => {
            const v = e.target.value as UpdateContentCarouselPayload["status"];
            if (v) onPatch({ status: v });
            setStatusPick(PLACEHOLDER);
          }}
        >
          <option value={PLACEHOLDER}>set…</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </label>

      <label className="text-xs text-neutral flex items-center gap-1.5">
        Platform
        <select
          className="select select-xs select-bordered text-base-content"
          value={platformPick}
          disabled={pending}
          aria-label="Set platform on the selected carousels"
          onChange={(e) => {
            const v = e.target.value;
            if (v === CLEAR_PLATFORM) onPatch({ platform: null });
            else if (v) onPatch({ platform: v as UpdateContentCarouselPayload["platform"] });
            setPlatformPick(PLACEHOLDER);
          }}
        >
          <option value={PLACEHOLDER}>set…</option>
          {PLATFORMS.map(([v, label]) => (
            <option key={v} value={v}>
              {label}
            </option>
          ))}
        </select>
      </label>

      <label className="text-xs text-neutral flex items-center gap-1.5">
        Post date
        <input
          type="date"
          className="input input-xs input-bordered text-base-content"
          value={datePick}
          disabled={pending}
          aria-label="Set post date on the selected carousels"
          onChange={(e) => {
            setDatePick(e.target.value);
            if (e.target.value) onPatch({ postDate: e.target.value });
          }}
        />
      </label>

      <div className="ml-auto flex items-center gap-2">
        <button
          type="button"
          className="btn btn-xs btn-outline gap-1.5"
          disabled={pending}
          onClick={onDuplicate}
        >
          <Copy size={12} />
          Duplicate
        </button>
        <button
          type="button"
          className="btn btn-xs btn-outline btn-error gap-1.5"
          disabled={pending}
          onClick={onDelete}
        >
          <Trash2 size={12} />
          Delete
        </button>
      </div>
    </div>
  );
}
