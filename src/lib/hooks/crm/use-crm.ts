import { useApi, useApiMutation } from "@/lib/hooks/shared/use-api";
import { CrmCampaignService } from "@/lib/services/crm/campaign.service";
import {
  CrmContentIdentityService,
  type ContentIdentityElementKey,
  type UpsertContentIdentityPayload,
} from "@/lib/services/crm/content-identity.service";
import { queryClient } from "@/lib/query/client";
import { notify } from "@/utils/shared/toast.utils";

// Subset of the production use-crm.ts: only the campaign + content-identity
// hooks this module consumes. Hook names, signatures, queryKeys and bodies are
// copied 1:1 — the hooks are the merge contract.

// useApi RUNTIME-unwraps a backend `{ items, total, page, perPage }` paginated response to
// the bare items array (data = items), while TypeScript keeps typing it as the wrapper — so
// consumers reading `.items` / `.total` get undefined at runtime. reWrapPaginated re-normalizes
// the result back to a `{ items, total, page, perPage }` wrapper so those reads work whether or
// not useApi unwrapped. Apply to every hook whose backend uses helpers.paginatedResponse.
function reWrapPaginated<Q extends { data: unknown }>(query: Q): Q {
  const raw = query.data as unknown;
  if (raw === undefined) return query;
  const w = raw as { items?: unknown[]; total?: number; page?: number; perPage?: number };
  const isArr = Array.isArray(raw);
  const items = isArr ? (raw as unknown[]) : (w.items ?? []);
  const wrapper = {
    items,
    total: isArr ? items.length : (w.total ?? items.length),
    page: isArr ? 1 : (w.page ?? 1),
    perPage: isArr ? items.length : (w.perPage ?? items.length),
  };
  return { ...query, data: wrapper } as unknown as Q;
}

// ═══════════════════════════════════════════════════════════════════════════════
// CAMPAIGNS (Newsletter)
// ═══════════════════════════════════════════════════════════════════════════════

export function useCrmCampaigns(filters?: { status?: string; page?: number; limit?: number }) {
  return reWrapPaginated(useApi({
    queryKey: ["crm", "campaigns", filters],
    queryFn: () => CrmCampaignService.list(filters),
  }));
}

export function useCrmCampaign(id: number) {
  return useApi({
    queryKey: ["crm", "campaigns", id],
    queryFn: () => CrmCampaignService.get(id),
    enabled: !!id,
  });
}

export function useCreateCampaign() {
  return useApiMutation({
    mutationFn: (data: { name: string; kpiBasket: string; kpiTopic: string; subject?: string; blogUrl?: string; filterCriteria?: Record<string, unknown> }) =>
      CrmCampaignService.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["crm", "campaigns"] });
      notify.success("Campaign created");
    },
  });
}

export function useSendCampaign() {
  return useApiMutation({
    mutationFn: (id: number) => CrmCampaignService.send(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["crm", "campaigns"] });
      notify.success("Campaign sent");
    },
  });
}

export function useCampaignPreview(id: number) {
  return useApi({
    queryKey: ["crm", "campaigns", id, "preview"],
    queryFn: () => CrmCampaignService.preview(id),
    enabled: !!id,
  });
}

export function useRecipientCount() {
  return useApiMutation({
    mutationFn: (filterCriteria: Record<string, unknown>) =>
      CrmCampaignService.recipientCount(filterCriteria),
  });
}

export function useCampaignAnalytics(id: number) {
  return useApi({
    queryKey: ["crm", "campaigns", id, "analytics"],
    queryFn: () => CrmCampaignService.analytics(id),
    enabled: !!id,
  });
}

// ═══════════════════════════════════════════════════════════════════════════════
// CONTENT-IDENTITY LAYER (brand voice / vocabulary / pillars / personas / pains / stories)
// Each point is an offering-scoped CrmScenario element.
// ═══════════════════════════════════════════════════════════════════════════════

export function useContentIdentityElement(
  offeringId: number | undefined,
  elementKey: ContentIdentityElementKey
) {
  return useApi({
    queryKey: ["crm", "content-identity", offeringId, elementKey],
    queryFn: () => CrmContentIdentityService.getElement(offeringId as number, elementKey),
    enabled: !!offeringId,
  });
}

export function useUpsertContentIdentityElement() {
  return useApiMutation({
    mutationFn: (payload: UpsertContentIdentityPayload) =>
      CrmContentIdentityService.upsertElement(payload),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["crm", "content-identity", variables.offeringId, variables.elementKey],
      });
      notify.success("Saved");
    },
  });
}

export function useOfferingsWithIdentity() {
  return useApi({
    queryKey: ["crm", "content-identity", "configured-offerings"],
    queryFn: () => CrmContentIdentityService.configuredOfferingIds(),
  });
}
