"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Upload,
  LayoutGrid,
  FileText,
  Search,
  X,
  CalendarDays,
  Trash2,
  ShieldAlert,
} from "lucide-react";
import {
  useContentCarousels,
  useImportCarousels,
  useDeleteContentCarousel,
  useBulkUpdateCarousels,
  useBulkDeleteCarousels,
  useDuplicateCarousel,
} from "@/lib/hooks/crm/use-content-carousel";
import { useContentIdentityElement } from "@/lib/hooks/crm/use-crm";
import {
  BIN_RETENTION_DAYS,
  type ContentCarousel,
  type ContentCarouselFilters,
  type UpdateContentCarouselPayload,
} from "@/lib/services/crm/content-carousel.service";
import type { ContentIdentityRow } from "@/lib/services/crm/content-identity.service";
import { csvToRows } from "@/lib/content-studio/csv";
import type { VocabularyContent } from "@/lib/content-studio/caption";
import {
  evaluateReadiness,
  needsAttention,
  type ReadinessReport,
} from "@/lib/content-studio/readiness";
import { CarouselSlide } from "@/components/crm/content-studio/CarouselSlide";
import { ConfirmDialog } from "@/components/crm/content-studio/ConfirmDialog";
import { ReadinessDot } from "@/components/crm/content-studio/ReadinessDot";
import { BulkActionBar } from "@/components/crm/content-studio/BulkActionBar";
import { carouselFont } from "@/components/crm/content-studio/font";
import { notify } from "@/utils/shared/toast.utils";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];
const ARCHETYPES = ["engine", "market", "moat", "growth", "workflow"];
const STATUSES = ["draft", "ready", "scheduled", "posted", "archived"];

const THUMB_W = 300; // px; the cover slide (432 wide) scales into this

// Operator Growth Program — the offering the content identity is
// scoped to, matching CaptionEditor and ReadinessPanel.
const IDENTITY_OFFERING_ID = 1;

// The grid asks for one page big enough to hold the whole fixture library, so
// the client-side readiness filter and "select all shown" both operate on the
// full set rather than a slice. See the REQUIRES BACKEND row in
// feature-carousel-readiness.md for what changes at real volume.
const LIBRARY_PAGE_SIZE = 100;

// One evaluated row: the carousel plus its readiness, computed once and reused
// by the dot, the filter and the count.
interface GradedCarousel {
  carousel: ContentCarousel;
  report: ReadinessReport;
}

function CoverThumb({ carousel }: { carousel: ContentCarousel }) {
  const slides = carousel.slides?.slides ?? [];
  const cover = slides[0];
  const scale = THUMB_W / 432;
  const h = Math.round(540 * scale);
  if (!cover) {
    return (
      <div
        style={{ width: THUMB_W, height: h }}
        className="bg-base-200 flex items-center justify-center text-neutral text-xs"
      >
        no cover
      </div>
    );
  }
  return (
    <div style={{ width: THUMB_W, height: h, overflow: "hidden" }}>
      <div style={{ transform: `scale(${scale})`, transformOrigin: "top left" }}>
        <CarouselSlide
          slide={cover}
          index={0}
          total={slides.length}
          format="ig"
          theme={carousel.theme}
          layout={carousel.layout}
        />
      </div>
    </div>
  );
}

export default function ContentStudioPage() {
  const fileRef = useRef<HTMLInputElement>(null);

  const [q, setQ] = useState("");
  const [day, setDay] = useState("");
  const [archetype, setArchetype] = useState("");
  const [status, setStatus] = useState("");
  const [attentionOnly, setAttentionOnly] = useState(false);
  const [selected, setSelected] = useState<number[]>([]);

  const hasFilters = !!(q || day || archetype || status || attentionOnly);
  const filters = useMemo(() => {
    const f: ContentCarouselFilters = { limit: LIBRARY_PAGE_SIZE };
    if (q) f.q = q;
    if (day) f.day = day;
    if (archetype) f.archetype = archetype;
    if (status) f.status = status;
    return f;
  }, [q, day, archetype, status]);

  const { data, isLoading } = useContentCarousels(filters);
  const { data: identity } = useContentIdentityElement(IDENTITY_OFFERING_ID, "vocabulary");
  const importMutation = useImportCarousels();
  const deleteMutation = useDeleteContentCarousel();
  const bulkUpdate = useBulkUpdateCarousels();
  const bulkDelete = useBulkDeleteCarousels();
  const duplicate = useDuplicateCarousel();

  const vocabulary = ((identity as ContentIdentityRow | null | undefined)?.content ??
    null) as VocabularyContent | null;

  // ?? [] in its own memo so the reference feeding the grade memo is stable.
  const rows = useMemo(() => (data as ContentCarousel[] | undefined) ?? [], [data]);

  const graded = useMemo<GradedCarousel[]>(
    () => rows.map((carousel) => ({ carousel, report: evaluateReadiness(carousel, vocabulary) })),
    [rows, vocabulary]
  );

  const list = useMemo(
    () => (attentionOnly ? graded.filter((g) => needsAttention(g.report)) : graded),
    [graded, attentionOnly]
  );
  const attentionCount = useMemo(
    () => graded.filter((g) => needsAttention(g.report)).length,
    [graded]
  );

  // A selection that survives a filter change would act on rows the agent can
  // no longer see, so every filter control clears it.
  const resetSelection = () => setSelected([]);
  const shownIds = useMemo(() => list.map((g) => g.carousel.id), [list]);
  const selectedShown = useMemo(
    () => selected.filter((id) => shownIds.includes(id)),
    [selected, shownIds]
  );
  const bulkPending = bulkUpdate.isPending || bulkDelete.isPending || duplicate.isPending;

  const toggleSelected = (id: number) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const [pendingDelete, setPendingDelete] = useState<ContentCarousel | null>(null);
  const [pendingBulk, setPendingBulk] = useState<"delete" | "duplicate" | null>(null);

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    try {
      await deleteMutation.mutateAsync(pendingDelete.id);
      setSelected((s) => s.filter((id) => id !== pendingDelete.id));
    } catch {
      notify.error("Could not move the carousel to the bin");
    } finally {
      setPendingDelete(null);
    }
  };

  const applyBulkPatch = async (patch: UpdateContentCarouselPayload) => {
    if (!selectedShown.length) return;
    try {
      await bulkUpdate.mutateAsync({ ids: selectedShown, payload: patch });
    } catch {
      notify.error("Could not update the selected carousels");
    }
  };

  const confirmBulkDelete = async () => {
    try {
      await bulkDelete.mutateAsync(selectedShown);
      resetSelection();
    } catch {
      notify.error("Could not move the selected carousels to the bin");
    } finally {
      setPendingBulk(null);
    }
  };

  // Sequential, not Promise.all: the mock keeps one in-memory list and the real
  // endpoint gets one call per copy, so a burst of parallel writes would race
  // on the externalId suffix walk.
  const confirmBulkDuplicate = async () => {
    let made = 0;
    try {
      for (const id of selectedShown) {
        await duplicate.mutateAsync(id);
        made += 1;
      }
      resetSelection();
    } catch {
      notify.error(
        made ? `Duplicated ${made} before the run stopped` : "Could not duplicate the selection"
      );
    } finally {
      setPendingBulk(null);
    }
  };

  const onFile = async (file: File) => {
    const text = await file.text();
    const rows = csvToRows(text);
    if (!rows.length) {
      notify.error("No rows found in the CSV");
      return;
    }
    importMutation.mutate({ rows, source: file.name });
  };

  const clearFilters = () => {
    setQ("");
    setDay("");
    setArchetype("");
    setStatus("");
    setAttentionOnly(false);
    resetSelection();
  };

  return (
    <div className="mx-auto max-w-6xl p-6 space-y-5">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <LayoutGrid size={22} className="text-primary" />
            Content Studio
          </h1>
          <p className="text-sm text-neutral mt-1">
            Import a carousel CSV generated in Claude Code, then browse the library.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/content-studio/bin" className="btn btn-ghost btn-sm gap-2">
            <Trash2 size={16} />
            Bin
          </Link>
          <Link href="/content-studio/schedule" className="btn btn-ghost btn-sm gap-2">
            <CalendarDays size={16} />
            Schedule
          </Link>
          <input
            ref={fileRef}
            type="file"
            accept=".csv"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onFile(f);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            className="btn btn-primary btn-sm gap-2"
            disabled={importMutation.isPending}
            onClick={() => fileRef.current?.click()}
          >
            <Upload size={16} />
            {importMutation.isPending ? "Importing…" : "Import CSV"}
          </button>
        </div>
      </div>

      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-3 border border-base-300 rounded-lg p-3 bg-base-100">
        <label className="input input-sm input-bordered flex items-center gap-2 w-56">
          <Search size={14} className="text-neutral" />
          <input
            type="text"
            className="grow"
            placeholder="Search title…"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              resetSelection();
            }}
          />
        </label>

        <select
          className="select select-sm select-bordered"
          value={archetype}
          onChange={(e) => {
            setArchetype(e.target.value);
            resetSelection();
          }}
        >
          <option value="">All archetypes</option>
          {ARCHETYPES.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>

        <select
          className="select select-sm select-bordered"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            resetSelection();
          }}
        >
          <option value="">Any status</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-1">
          <button
            type="button"
            className={`btn btn-xs ${day === "" ? "btn-primary" : "btn-ghost"}`}
            onClick={() => {
              setDay("");
              resetSelection();
            }}
          >
            All
          </button>
          {DAYS.map((d) => (
            <button
              key={d}
              type="button"
              className={`btn btn-xs ${day === d ? "btn-primary" : "btn-ghost"}`}
              onClick={() => {
                setDay(d);
                resetSelection();
              }}
            >
              {d}
            </button>
          ))}
        </div>

        <button
          type="button"
          className={`btn btn-xs gap-1 ${attentionOnly ? "btn-warning" : "btn-ghost"}`}
          title="Only carousels with a blocker or a warning"
          aria-pressed={attentionOnly}
          onClick={() => {
            setAttentionOnly((v) => !v);
            resetSelection();
          }}
        >
          <ShieldAlert size={12} /> Needs attention
          <span className="badge badge-xs">{attentionCount}</span>
        </button>

        {hasFilters && (
          <button type="button" className="btn btn-ghost btn-xs gap-1" onClick={clearFilters}>
            <X size={12} /> Clear
          </button>
        )}
        <span className="text-xs text-neutral ml-auto">{list.length} shown</span>
      </div>

      <BulkActionBar
        count={selectedShown.length}
        total={list.length}
        pending={bulkPending}
        onSelectAll={() => setSelected(shownIds)}
        onClear={resetSelection}
        onPatch={applyBulkPatch}
        onDuplicate={() => setPendingBulk("duplicate")}
        onDelete={() => setPendingBulk("delete")}
      />

      {isLoading ? (
        <div className="text-sm text-neutral">Loading…</div>
      ) : list.length === 0 ? (
        <div className="border border-dashed border-base-300 rounded-lg p-10 text-center">
          <FileText size={28} className="mx-auto text-neutral mb-3" />
          <p className="text-sm text-neutral">
            {hasFilters
              ? "No carousels match these filters."
              : "No carousels yet. Import a CSV to get started."}
          </p>
        </div>
      ) : (
        <div className={`flex flex-wrap gap-5 ${carouselFont.variable}`}>
          {list.map(({ carousel: c, report }) => {
            const checked = selected.includes(c.id);
            return (
              // The checkbox and the delete control are siblings of the Link,
              // not children: a control may not nest inside an anchor.
              <div key={c.id} className="group relative" style={{ width: THUMB_W }}>
                <Link
                  href={`/content-studio/${c.id}`}
                  className={`block rounded-lg border bg-base-100 overflow-hidden hover:border-primary/50 hover:shadow-md transition-all ${
                    checked ? "border-primary" : "border-base-300"
                  }`}
                >
                  <CoverThumb carousel={c} />
                  <div className="p-3 border-t border-base-200">
                    <div className="flex items-center justify-between gap-2">
                      <span className="badge badge-sm badge-primary badge-outline uppercase">
                        {c.day}
                      </span>
                      <span className="text-[10px] uppercase tracking-wide text-neutral">
                        {c.archetype}
                      </span>
                    </div>
                    <h3 className="font-semibold text-sm mt-2 leading-snug group-hover:text-primary transition-colors">
                      {c.title}
                    </h3>
                    <div className="flex items-center justify-between mt-2 text-xs text-neutral">
                      <span className="flex items-center gap-1.5">
                        <ReadinessDot report={report} />
                        {c.slides?.slides?.length ?? 0} slides
                      </span>
                      <span className="badge badge-ghost badge-sm">{c.status}</span>
                    </div>
                  </div>
                </Link>
                {/* Visible on hover, and permanently once anything is selected —
                    a selection that vanishes when the pointer leaves is unusable.
                    The light plate is the wrapper, not the box: putting a
                    background on the input itself overrides its own checked fill
                    and an unchecked box would otherwise sit on a dark cover. */}
                <span
                  className={`absolute top-2 left-2 rounded bg-base-100 p-0.5 leading-none transition-opacity ${
                    checked || selected.length
                      ? "opacity-100"
                      : "opacity-0 group-hover:opacity-100 focus-within:opacity-100"
                  }`}
                >
                  <input
                    type="checkbox"
                    className="checkbox checkbox-sm checkbox-primary block"
                    checked={checked}
                    aria-label={`Select ${c.title}`}
                    onChange={() => toggleSelected(c.id)}
                  />
                </span>
                <button
                  type="button"
                  className="btn btn-xs btn-circle btn-error absolute top-2 right-2 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
                  title="Delete carousel"
                  aria-label={`Delete ${c.title}`}
                  onClick={() => setPendingDelete(c)}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={!!pendingDelete}
        title="Delete carousel"
        message={`${pendingDelete?.title ?? ""} moves to the bin. You can restore it for ${BIN_RETENTION_DAYS} days.`}
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        pending={deleteMutation.isPending}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />

      <ConfirmDialog
        open={pendingBulk === "delete"}
        title="Delete selected carousels"
        message={`${selectedShown.length} carousel${selectedShown.length === 1 ? "" : "s"} move to the bin. You can restore them for ${BIN_RETENTION_DAYS} days.`}
        confirmLabel={`Delete ${selectedShown.length}`}
        pendingLabel="Deleting…"
        pending={bulkDelete.isPending}
        onConfirm={confirmBulkDelete}
        onCancel={() => setPendingBulk(null)}
      />

      <ConfirmDialog
        open={pendingBulk === "duplicate"}
        title="Duplicate selected carousels"
        message={`${selectedShown.length} cop${selectedShown.length === 1 ? "y" : "ies"} will be created as drafts, with the slides, palette and caption carried over and the schedule cleared.`}
        confirmLabel={`Duplicate ${selectedShown.length}`}
        pendingLabel="Duplicating…"
        pending={duplicate.isPending}
        onConfirm={confirmBulkDuplicate}
        onCancel={() => setPendingBulk(null)}
      />
    </div>
  );
}
