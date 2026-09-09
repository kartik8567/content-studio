"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Copy, Trash2 } from "lucide-react";
import {
  useContentCarousel,
  useUpdateContentCarousel,
  useDeleteContentCarousel,
  useDuplicateCarousel,
} from "@/lib/hooks/crm/use-content-carousel";
import { CarouselViewer } from "@/components/crm/content-studio/CarouselViewer";
import { ScheduleControls } from "@/components/crm/content-studio/ScheduleControls";
import { SocialLinks } from "@/components/crm/content-studio/SocialLinks";
import { CaptionEditor } from "@/components/crm/content-studio/CaptionEditor";
import { ReadinessPanel } from "@/components/crm/content-studio/ReadinessPanel";
import { ConfirmDialog } from "@/components/crm/content-studio/ConfirmDialog";
import {
  BIN_RETENTION_DAYS,
  type ContentCarousel,
} from "@/lib/services/crm/content-carousel.service";
import { notify } from "@/utils/shared/toast.utils";

export default function CarouselDetailPage({
  params,
}: {
  params: Promise<{ carouselId: string }>;
}) {
  const { carouselId } = use(params);
  const router = useRouter();
  const id = Number(carouselId);
  const { data, isLoading } = useContentCarousel(id);
  const carousel = data as ContentCarousel | undefined;
  const update = useUpdateContentCarousel(id);
  const del = useDeleteContentCarousel();
  const duplicate = useDuplicateCarousel();

  const [confirming, setConfirming] = useState(false);

  const confirmDelete = async () => {
    try {
      await del.mutateAsync(id);
      setConfirming(false);
      router.push("/content-studio");
    } catch {
      notify.error("Could not move the carousel to the bin");
      setConfirming(false);
    }
  };

  // Route to the copy: "remix this one" is one click from the record you are
  // reading, and landing on the original would leave you unsure it worked.
  const onDuplicate = async () => {
    try {
      const copy = await duplicate.mutateAsync(id);
      router.push(`/content-studio/${copy.id}`);
    } catch {
      notify.error("Could not duplicate the carousel");
    }
  };

  return (
    <div className="mx-auto max-w-6xl p-6 space-y-5">
      <Link
        href="/content-studio"
        className="inline-flex items-center gap-1.5 text-sm text-neutral hover:text-base-content"
      >
        <ArrowLeft size={15} /> Content Studio
      </Link>

      {isLoading ? (
        <div className="text-sm text-neutral">Loading…</div>
      ) : !carousel ? (
        <div className="text-sm text-neutral">Carousel not found.</div>
      ) : (
        <>
          <div className="flex items-center gap-3 flex-wrap">
            <span className="badge badge-primary badge-outline uppercase">{carousel.day}</span>
            <h1 className="text-xl font-bold">{carousel.title}</h1>
            <span className="text-[11px] uppercase tracking-wide text-neutral">
              {carousel.archetype}
            </span>
            <span className="badge badge-ghost badge-sm">{carousel.status}</span>
            <div className="ml-auto flex items-center gap-1">
              {carousel.status === "archived" ? (
                <button
                  type="button"
                  className="btn btn-ghost btn-xs"
                  disabled={update.isPending}
                  onClick={() => update.mutate({ status: "draft" })}
                >
                  Restore
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-ghost btn-xs"
                  disabled={update.isPending}
                  onClick={() => update.mutate({ status: "archived" })}
                >
                  Archive
                </button>
              )}
              <button
                type="button"
                className="btn btn-ghost btn-xs gap-1.5"
                disabled={duplicate.isPending}
                onClick={onDuplicate}
              >
                <Copy size={13} />
                {duplicate.isPending ? "Duplicating…" : "Duplicate"}
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-xs gap-1.5 text-error"
                disabled={del.isPending}
                onClick={() => setConfirming(true)}
              >
                <Trash2 size={13} />
                Delete
              </button>
            </div>
          </div>
          <ReadinessPanel carousel={carousel} />
          <div className="flex flex-wrap items-start gap-4">
            <ScheduleControls carousel={carousel} />
            <SocialLinks key={carousel.id} carousel={carousel} />
          </div>
          <CaptionEditor key={carousel.id} carousel={carousel} />
          <CarouselViewer
            carousel={carousel}
            onThemeChange={(theme) => update.mutate({ theme })}
            onLayoutChange={(layout) => update.mutate({ layout })}
          />
          <ConfirmDialog
            open={confirming}
            title="Delete carousel"
            message={`${carousel.title} moves to the bin. You can restore it for ${BIN_RETENTION_DAYS} days.`}
            confirmLabel="Delete"
            pendingLabel="Deleting…"
            pending={del.isPending}
            onConfirm={confirmDelete}
            onCancel={() => setConfirming(false)}
          />
        </>
      )}
    </div>
  );
}
