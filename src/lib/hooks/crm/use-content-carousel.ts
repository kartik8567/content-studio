import { useApi, useApiMutation } from "@/lib/hooks/shared/use-api";
import { CrmContentCarouselService } from "@/lib/services/crm/content-carousel.service";
import type {
  ContentCarouselFilters,
  ImportRow,
  UpdateContentCarouselPayload,
} from "@/lib/services/crm/content-carousel.service";
import { queryClient } from "@/lib/query/client";
import { notify } from "@/utils/shared/toast.utils";

export function useContentCarousels(filters?: ContentCarouselFilters) {
  return useApi({
    queryKey: ["crm", "content-carousels", filters],
    queryFn: () => CrmContentCarouselService.list(filters),
  });
}

export function useContentCarousel(id: number) {
  return useApi({
    queryKey: ["crm", "content-carousel", id],
    queryFn: () => CrmContentCarouselService.get(id),
    enabled: !!id,
  });
}

export function useImportCarousels() {
  return useApiMutation({
    mutationFn: (vars: { rows: ImportRow[]; source?: string }) =>
      CrmContentCarouselService.import(vars.rows, vars.source),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["crm", "content-carousels"] });
      notify.success(
        `Imported ${result.imported} carousel${result.imported === 1 ? "" : "s"} (${result.created} new, ${result.updated} updated)`
      );
    },
  });
}

export function useUpdateContentCarousel(id: number) {
  return useApiMutation({
    mutationFn: (payload: UpdateContentCarouselPayload) =>
      CrmContentCarouselService.update(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["crm", "content-carousels"] });
      queryClient.invalidateQueries({ queryKey: ["crm", "content-carousel", id] });
      notify.success("Carousel updated");
    },
  });
}

export function useDeleteContentCarousel() {
  return useApiMutation({
    mutationFn: (id: number) => CrmContentCarouselService.remove(id),
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: ["crm", "content-carousels"] });
      queryClient.invalidateQueries({ queryKey: ["crm", "content-carousel", id] });
      notify.success("Carousel moved to the bin");
    },
  });
}

export function useBinnedCarousels() {
  return useApi({
    queryKey: ["crm", "content-carousels", "bin"],
    queryFn: () => CrmContentCarouselService.listBin(),
  });
}

export function useRestoreCarousel() {
  return useApiMutation({
    mutationFn: (id: number) => CrmContentCarouselService.restore(id),
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: ["crm", "content-carousels"] });
      queryClient.invalidateQueries({ queryKey: ["crm", "content-carousel", id] });
      notify.success("Carousel restored");
    },
  });
}

export function usePurgeCarousel() {
  return useApiMutation({
    mutationFn: (id: number) => CrmContentCarouselService.purge(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["crm", "content-carousels"] });
      notify.success("Carousel deleted permanently");
    },
  });
}

// ── Bulk operations + duplicate (feature-carousel-bulk-actions) ─────────────
// All three invalidate the whole "content-carousels" key rather than a row at
// a time: a bulk write touches an unknown set, and the copy is a new row the
// list has never seen.

export function useBulkUpdateCarousels() {
  return useApiMutation({
    mutationFn: (vars: { ids: number[]; payload: UpdateContentCarouselPayload }) =>
      CrmContentCarouselService.bulkUpdate(vars.ids, vars.payload),
    onSuccess: (result, vars) => {
      queryClient.invalidateQueries({ queryKey: ["crm", "content-carousels"] });
      for (const id of vars.ids) {
        queryClient.invalidateQueries({ queryKey: ["crm", "content-carousel", id] });
      }
      notify.success(
        `Updated ${result.updated} carousel${result.updated === 1 ? "" : "s"}${
          result.skipped ? ` (${result.skipped} skipped)` : ""
        }`
      );
    },
  });
}

export function useBulkDeleteCarousels() {
  return useApiMutation({
    mutationFn: (ids: number[]) => CrmContentCarouselService.bulkRemove(ids),
    onSuccess: (result, ids) => {
      queryClient.invalidateQueries({ queryKey: ["crm", "content-carousels"] });
      for (const id of ids) {
        queryClient.invalidateQueries({ queryKey: ["crm", "content-carousel", id] });
      }
      notify.success(
        `Moved ${result.deleted} carousel${result.deleted === 1 ? "" : "s"} to the bin`
      );
    },
  });
}

export function useDuplicateCarousel() {
  return useApiMutation({
    mutationFn: (id: number) => CrmContentCarouselService.duplicate(id),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["crm", "content-carousels"] });
      notify.success(`Duplicated as "${result.title}"`);
    },
  });
}
