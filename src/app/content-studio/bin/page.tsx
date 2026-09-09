"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, RotateCcw, Trash2 } from "lucide-react";
import {
  useBinnedCarousels,
  useRestoreCarousel,
  usePurgeCarousel,
} from "@/lib/hooks/crm/use-content-carousel";
import {
  BIN_RETENTION_DAYS,
  type ContentCarousel,
} from "@/lib/services/crm/content-carousel.service";
import { ConfirmDialog } from "@/components/crm/content-studio/ConfirmDialog";
import { notify } from "@/utils/shared/toast.utils";

const DAY_MS = 86_400_000;

const STATUS_BADGE: Record<string, string> = {
  draft: "badge-ghost",
  ready: "badge-info",
  scheduled: "badge-primary",
  posted: "badge-success",
  archived: "badge-neutral",
};

function daysLeft(deletedAt: string | null): number {
  if (!deletedAt) return BIN_RETENTION_DAYS;
  const elapsed = Date.now() - new Date(deletedAt).getTime();
  return Math.max(0, Math.ceil(BIN_RETENTION_DAYS - elapsed / DAY_MS));
}

export default function BinPage() {
  const { data, isLoading } = useBinnedCarousels();
  const restore = useRestoreCarousel();
  const purge = usePurgeCarousel();
  const list = (data as ContentCarousel[] | undefined) ?? [];

  const [pendingPurge, setPendingPurge] = useState<ContentCarousel | null>(null);

  const onRestore = async (id: number) => {
    try {
      await restore.mutateAsync(id);
    } catch {
      notify.error("Could not restore the carousel");
    }
  };

  const confirmPurge = async () => {
    if (!pendingPurge) return;
    try {
      await purge.mutateAsync(pendingPurge.id);
    } catch {
      notify.error("Could not delete the carousel");
    } finally {
      setPendingPurge(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl p-6 space-y-4">
      <Link
        href="/content-studio"
        className="inline-flex items-center gap-1.5 text-sm text-neutral hover:text-base-content"
      >
        <ArrowLeft size={15} /> Content Studio
      </Link>

      <div className="flex items-center gap-3 flex-wrap">
        <h1 className="text-xl font-bold">Bin</h1>
        <span className="text-xs text-neutral">
          Deleted carousels are purged after {BIN_RETENTION_DAYS} days.
        </span>
      </div>

      {isLoading ? (
        <div className="text-sm text-neutral">Loading…</div>
      ) : list.length === 0 ? (
        <div className="border border-dashed border-base-300 rounded-lg p-10 text-center">
          <Trash2 size={28} className="mx-auto text-neutral mb-3" />
          <p className="text-sm text-neutral">The bin is empty.</p>
        </div>
      ) : (
        <div className="overflow-x-auto border border-base-300 rounded-lg bg-base-100">
          <table className="table table-sm">
            <thead>
              <tr>
                <th>Title</th>
                <th>Day</th>
                <th>Archetype</th>
                <th>Status</th>
                <th>Deleted</th>
                <th>Time left</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {list.map((c) => {
                const left = daysLeft(c.deletedAt);
                return (
                  <tr key={c.id} className="hover">
                    <td className="font-medium">{c.title}</td>
                    <td>
                      <span className="badge badge-sm badge-primary badge-outline uppercase">
                        {c.day}
                      </span>
                    </td>
                    <td className="text-xs uppercase tracking-wide text-neutral">{c.archetype}</td>
                    <td>
                      <span className={`badge badge-sm ${STATUS_BADGE[c.status] || "badge-ghost"}`}>
                        {c.status}
                      </span>
                    </td>
                    <td className="text-xs text-neutral">
                      {c.deletedAt ? new Date(c.deletedAt).toLocaleDateString() : "—"}
                    </td>
                    <td>
                      <span className={`text-xs ${left <= 7 ? "text-error" : "text-neutral"}`}>
                        {left} day{left === 1 ? "" : "s"}
                      </span>
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          className="btn btn-ghost btn-xs gap-1.5"
                          disabled={restore.isPending}
                          onClick={() => onRestore(c.id)}
                        >
                          <RotateCcw size={13} />
                          Restore
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-xs gap-1.5 text-error"
                          disabled={purge.isPending}
                          onClick={() => setPendingPurge(c)}
                        >
                          <Trash2 size={13} />
                          Delete permanently
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={!!pendingPurge}
        title="Delete permanently"
        message={`${pendingPurge?.title ?? ""} will be deleted for good. This cannot be undone.`}
        confirmLabel="Delete permanently"
        pendingLabel="Deleting…"
        pending={purge.isPending}
        onConfirm={confirmPurge}
        onCancel={() => setPendingPurge(null)}
      />
    </div>
  );
}
