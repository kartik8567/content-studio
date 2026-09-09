"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { routes } from "@/config/routes";
import {
  useCrmCampaigns,
  useCreateCampaign,
  useSendCampaign,
  useRecipientCount,
} from "@/lib/hooks/crm";
import { ArrowLeft, Plus, Send, Eye, Users } from "lucide-react";
import { ignoreTextSelection } from "@/utils/shared/selection.utils";

const KPI_BASKETS = ["revenue", "growth", "operations"] as const;
const KPI_TOPICS: Record<string, string[]> = {
  revenue: ["lead_generation", "sales_conversion"],
  growth: ["csat_nps", "upselling", "cross_selling"],
  operations: ["quality", "tat", "pat_margins"],
};

import { LIFECYCLE_STAGE_VALUES as MAIN_STAGES } from "@/lib/constants/crm-stages";

const POOL_STATUSES = [
  "unallocated",
  "allocated",
  "dialled",
  "follow_up",
  "terminal",
  "dnd",
  "high_value",
] as const;

interface FilterCriteria {
  currentMainStage: string[];
  tags: string;
  assignedTo: string;
  poolStatus: string;
}

const EMPTY_FILTER: FilterCriteria = {
  currentMainStage: [],
  tags: "",
  assignedTo: "",
  poolStatus: "",
};

function buildFilterPayload(f: FilterCriteria): Record<string, unknown> | undefined {
  const out: Record<string, unknown> = {};
  if (f.currentMainStage.length > 0) out.currentMainStage = f.currentMainStage;
  if (f.tags.trim()) out.tags = f.tags.split(",").map((t) => t.trim()).filter(Boolean);
  if (f.assignedTo.trim()) out.assignedTo = f.assignedTo.trim();
  if (f.poolStatus) out.poolStatus = f.poolStatus;
  return Object.keys(out).length > 0 ? out : undefined;
}

export default function CampaignsPage() {
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useState<string>("");
  const { data, isLoading } = useCrmCampaigns({
    status: statusFilter || undefined,
    page: 1,
    limit: 50,
  });
  const createMutation = useCreateCampaign();
  const sendMutation = useSendCampaign();
  const recipientCountMutation = useRecipientCount();

  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    name: "",
    kpiBasket: "revenue",
    kpiTopic: "lead_generation",
    subject: "",
    blogUrl: "",
  });
  const [filters, setFilters] = useState<FilterCriteria>({ ...EMPTY_FILTER });
  const [matchCount, setMatchCount] = useState<number | null>(null);

  const items = data?.items ?? [];

  const checkRecipientCount = useCallback(async () => {
    const payload = buildFilterPayload(filters);
    const result = await recipientCountMutation.mutateAsync(payload || {});
    setMatchCount(result?.count ?? 0);
  }, [filters, recipientCountMutation]);

  async function handleCreate() {
    const filterPayload = buildFilterPayload(filters);
    await createMutation.mutateAsync({
      name: form.name,
      kpiBasket: form.kpiBasket,
      kpiTopic: form.kpiTopic,
      subject: form.subject || undefined,
      blogUrl: form.blogUrl || undefined,
      filterCriteria: filterPayload,
    });
    setShowCreate(false);
    setForm({ name: "", kpiBasket: "revenue", kpiTopic: "lead_generation", subject: "", blogUrl: "" });
    setFilters({ ...EMPTY_FILTER });
    setMatchCount(null);
  }

  function toggleStage(stage: string) {
    setFilters((f) => {
      const stages = f.currentMainStage.includes(stage)
        ? f.currentMainStage.filter((s) => s !== stage)
        : [...f.currentMainStage, stage];
      return { ...f, currentMainStage: stages };
    });
    setMatchCount(null);
  }

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => router.push(routes.crm.home())} className="btn btn-ghost btn-sm">
          <ArrowLeft size={16} />
        </button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold">Newsletter Campaigns</h1>
          <p className="text-base-content/60 text-sm">Send targeted newsletters, track engagement</p>
        </div>
        <button onClick={() => setShowCreate(true)} className="btn btn-primary btn-sm gap-2">
          <Plus size={14} /> New Campaign
        </button>
      </div>

      {/* Status filter */}
      <div className="flex gap-2 mb-4">
        {["", "draft", "sent"].map((s) => (
          <button
            key={s || "all"}
            className={`btn btn-sm ${statusFilter === s ? "btn-primary" : "btn-ghost"}`}
            onClick={() => setStatusFilter(s)}
          >
            {s === "" ? "All" : s}
          </button>
        ))}
      </div>

      {/* Create form */}
      {showCreate && (
        <div className="card bg-base-100 border border-primary/30 p-6 mb-6">
          <h3 className="font-bold mb-4">Create Campaign</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="form-control">
              <label className="label"><span className="label-text">Campaign Name</span></label>
              <input
                className="input input-bordered input-sm"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. May 2026 - Sales Conversion"
              />
            </div>
            <div className="form-control">
              <label className="label"><span className="label-text">KPI Basket</span></label>
              <select
                className="select select-bordered select-sm"
                value={form.kpiBasket}
                onChange={(e) => {
                  const basket = e.target.value;
                  setForm((f) => ({ ...f, kpiBasket: basket, kpiTopic: KPI_TOPICS[basket][0] }));
                }}
              >
                {KPI_BASKETS.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>
            <div className="form-control">
              <label className="label"><span className="label-text">KPI Topic</span></label>
              <select
                className="select select-bordered select-sm"
                value={form.kpiTopic}
                onChange={(e) => setForm((f) => ({ ...f, kpiTopic: e.target.value }))}
              >
                {KPI_TOPICS[form.kpiBasket].map((t) => (
                  <option key={t} value={t}>{t.replace(/_/g, " ")}</option>
                ))}
              </select>
            </div>
            <div className="form-control">
              <label className="label"><span className="label-text">Email Subject</span></label>
              <input
                className="input input-bordered input-sm"
                value={form.subject}
                onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}
                placeholder="Optional — defaults to campaign name"
              />
            </div>
            <div className="form-control md:col-span-2">
              <label className="label"><span className="label-text">Blog URL</span></label>
              <input
                className="input input-bordered input-sm"
                value={form.blogUrl}
                onChange={(e) => setForm((f) => ({ ...f, blogUrl: e.target.value }))}
                placeholder="e.g. /blog/sales-conversion-ownership"
              />
            </div>
          </div>

          {/* Filter Criteria */}
          <div className="divider text-xs text-base-content/50">Target Audience</div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="form-control md:col-span-2">
              <label className="label"><span className="label-text">Pipeline Stage</span></label>
              <div className="flex flex-wrap gap-2">
                {MAIN_STAGES.map((stage) => (
                  <button
                    key={stage}
                    type="button"
                    className={`badge badge-lg cursor-pointer ${
                      filters.currentMainStage.includes(stage) ? "badge-primary" : "badge-ghost"
                    }`}
                    onClick={() => toggleStage(stage)}
                  >
                    {stage}
                  </button>
                ))}
              </div>
              <span className="label-text-alt mt-1 text-base-content/50">
                Select stages to target. Leave empty for all stages.
              </span>
            </div>
            <div className="form-control">
              <label className="label"><span className="label-text">Pool Status</span></label>
              <select
                className="select select-bordered select-sm"
                value={filters.poolStatus}
                onChange={(e) => {
                  setFilters((f) => ({ ...f, poolStatus: e.target.value }));
                  setMatchCount(null);
                }}
              >
                <option value="">Any</option>
                {POOL_STATUSES.map((ps) => (
                  <option key={ps} value={ps}>{ps.replace(/_/g, " ")}</option>
                ))}
              </select>
            </div>
            <div className="form-control">
              <label className="label"><span className="label-text">Assigned To (user ID)</span></label>
              <input
                className="input input-bordered input-sm"
                value={filters.assignedTo}
                onChange={(e) => {
                  setFilters((f) => ({ ...f, assignedTo: e.target.value }));
                  setMatchCount(null);
                }}
                placeholder="Optional"
              />
            </div>
            <div className="form-control md:col-span-2">
              <label className="label"><span className="label-text">Tags (comma-separated)</span></label>
              <input
                className="input input-bordered input-sm"
                value={filters.tags}
                onChange={(e) => {
                  setFilters((f) => ({ ...f, tags: e.target.value }));
                  setMatchCount(null);
                }}
                placeholder="e.g. saas, enterprise, inbound"
              />
            </div>
          </div>

          {/* Recipient count check */}
          <div className="flex items-center gap-3 mt-4">
            <button
              className="btn btn-ghost btn-sm gap-2"
              onClick={checkRecipientCount}
              disabled={recipientCountMutation.isPending}
            >
              <Users size={14} />
              {recipientCountMutation.isPending ? "Checking..." : "Check recipient count"}
            </button>
            {matchCount !== null && (
              <span className="text-sm font-semibold">
                {matchCount} contact{matchCount !== 1 ? "s" : ""} match
              </span>
            )}
          </div>

          <div className="flex gap-2 mt-4">
            <button
              className="btn btn-primary btn-sm"
              onClick={handleCreate}
              disabled={!form.name || createMutation.isPending}
            >
              {createMutation.isPending ? "Creating..." : "Create Campaign"}
            </button>
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setShowCreate(false);
                setMatchCount(null);
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Campaigns list */}
      {isLoading ? (
        <div className="flex justify-center py-12">
          <span className="loading loading-spinner loading-lg" />
        </div>
      ) : items.length === 0 ? (
        <div className="text-center py-12 text-base-content/50">
          No campaigns yet. Create one to start sending newsletters.
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {items.map((c) => (
            <div
              key={c.id}
              className="card bg-base-100 border border-base-300 p-4 hover:border-primary/50 cursor-pointer transition-all"
              onClick={ignoreTextSelection(() => router.push(routes.crm.campaign(String(c.id))))}
            >
              <div className="flex items-start gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-semibold">{c.name}</h3>
                    <span className={`badge badge-sm ${c.status === "sent" ? "badge-success" : "badge-ghost"}`}>
                      {c.status}
                    </span>
                  </div>
                  <div className="flex gap-4 text-xs text-base-content/50">
                    <span>{c.kpiBasket} / {c.kpiTopic.replace(/_/g, " ")}</span>
                    {c._count?.recipients !== undefined && (
                      <span>{c._count.recipients} recipients</span>
                    )}
                    {c.sentAt && <span>Sent {new Date(c.sentAt).toLocaleDateString()}</span>}
                  </div>
                </div>
                <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                  {c.status === "draft" && (
                    <button
                      className="btn btn-ghost btn-xs"
                      onClick={() => {
                        if (confirm("Send this campaign to all matching contacts?")) {
                          sendMutation.mutateAsync(c.id);
                        }
                      }}
                      disabled={sendMutation.isPending}
                      title="Send campaign"
                    >
                      <Send size={14} />
                    </button>
                  )}
                  {c.status === "sent" && (
                    <button
                      className="btn btn-ghost btn-xs"
                      onClick={() => router.push(routes.crm.campaign(String(c.id)))}
                      title="View analytics"
                    >
                      <Eye size={14} />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
