import { ApiError, delay, type ApiResult } from "@/lib/api/client";
import fixtures from "@/data/campaigns.json";

// Newsletter campaigns. MOCK: the production service calls
// /v3/platform/crm/campaigns; here every method resolves from in-memory fixture
// state after a simulated delay. Class name and every method signature are
// copied 1:1 from production — do NOT change them.

export interface CrmCampaign {
  id: number;
  orgId: number;
  name: string;
  kpiBasket: string;
  kpiTopic: string;
  subject: string | null;
  blogUrl: string | null;
  filterCriteria: Record<string, unknown> | null;
  status: "draft" | "sent";
  sentAt: string | null;
  createdAt: string;
  _count?: { recipients: number; engagements: number };
  clickedCount?: number;
}

export interface CampaignAnalytics {
  campaign: CrmCampaign;
  summary: {
    totalRecipients: number;
    clickedCount: number;
    clickRate: number;
    avgTimeSeconds: number;
    avgScrollPercent: number;
    totalEngagements: number;
  };
  recipients: CampaignRecipient[];
}

export interface CampaignRecipient {
  contactId: number;
  contactName: string;
  contactEmail: string;
  companyId: number | null;
  clickedAt: string | null;
  engagement: {
    sectionsViewed: string[];
    timeSpentSeconds: number;
    scrollDepthPercent: number;
  } | null;
  engagementScore: number;
}

export interface CampaignPreview {
  html: string;
  subject: string;
  recipientCount: number;
}

export interface CreateCampaignPayload {
  name: string;
  kpiBasket: string;
  kpiTopic: string;
  subject?: string;
  blogUrl?: string;
  filterCriteria?: Record<string, unknown>;
}

export interface CampaignListFilters {
  status?: string;
  kpiBasket?: string;
  kpiTopic?: string;
  page?: number;
  limit?: number;
}

// ── Fixture shapes (mock-only, see MOCK-DATA-GUIDE.md) ──────────────────────

interface MockContact {
  id: number;
  name: string;
  email: string;
  companyId: number | null;
  companyName: string;
  currentMainStage: string;
  poolStatus: string;
  tags: string[];
  assignedTo: string | null;
}

interface MockEngagement {
  contactId: number;
  clickedAt: string | null;
  timeSpentSeconds: number;
  scrollDepthPercent: number;
  sectionsViewed: string[];
}

// ── In-memory state (resets on refresh — by design) ─────────────────────────

const campaigns: CrmCampaign[] = (
  fixtures.campaigns as unknown as CrmCampaign[]
).map((c) => ({ ...c }));

const contacts: MockContact[] = fixtures.contacts as unknown as MockContact[];

const recipientsByCampaign = new Map<number, number[]>(
  Object.entries(fixtures.recipients as unknown as Record<string, number[]>).map(
    ([k, v]) => [Number(k), [...v]]
  )
);

const engagementsByCampaign = new Map<number, MockEngagement[]>(
  Object.entries(
    fixtures.engagements as unknown as Record<string, MockEngagement[]>
  ).map(([k, v]) => [Number(k), v.map((e) => ({ ...e }))])
);

let nextId = Math.max(...campaigns.map((c) => c.id)) + 1;

// Which contacts match a campaign's filterCriteria (the audience filter).
function matchContacts(filterCriteria: Record<string, unknown> | null | undefined): MockContact[] {
  if (!filterCriteria) return [...contacts];
  const stages = filterCriteria.currentMainStage as string[] | undefined;
  const tags = filterCriteria.tags as string[] | undefined;
  const assignedTo = filterCriteria.assignedTo as string | undefined;
  const poolStatus = filterCriteria.poolStatus as string | undefined;
  return contacts.filter((c) => {
    if (stages && stages.length > 0 && !stages.includes(c.currentMainStage)) return false;
    if (poolStatus && c.poolStatus !== poolStatus) return false;
    if (assignedTo && c.assignedTo !== assignedTo) return false;
    if (tags && tags.length > 0 && !tags.some((t) => c.tags.includes(t))) return false;
    return true;
  });
}

// Backend scoring: +1 clicked, +2 time > 120s, +3 scroll > 60%.
function scoreOf(clickedAt: string | null, e: MockEngagement | undefined): number {
  let score = 0;
  if (clickedAt) score += 1;
  if (e) {
    if (e.timeSpentSeconds > 120) score += 2;
    if (e.scrollDepthPercent > 60) score += 3;
  }
  return score;
}

function buildPreviewHtml(campaign: CrmCampaign): string {
  const subject = campaign.subject || campaign.name;
  const blogUrl = campaign.blogUrl || "#";
  return [
    `<div style="font-family: 'Helvetica Neue', Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #14161c;">`,
    `<div style="background: #020617; color: #ffffff; padding: 28px 32px;">`,
    `<p style="margin:0; font-size:11px; letter-spacing:0.15em; text-transform:uppercase; color:#93c5fd;">Northwind &middot; Niche Leaders</p>`,
    `<h1 style="margin:12px 0 0; font-size:24px; line-height:1.2;">${subject}</h1>`,
    `</div>`,
    `<div style="padding: 28px 32px;">`,
    `<p style="font-size:15px; line-height:1.6;">Namaste {{firstName}},</p>`,
    `<p style="font-size:15px; line-height:1.6;">One number this week: the median owner-approved quotation takes <b>11 days</b> to leave the factory. The buyer decided in four. This issue walks through the ${campaign.kpiTopic.replace(/_/g, " ")} playbook our cohort used to close that gap.</p>`,
    `<h2 style="font-size:17px; margin:24px 0 8px;">Inside this issue</h2>`,
    `<ul style="font-size:15px; line-height:1.8; padding-left:20px; margin:0;">`,
    `<li>The diagnostic: where the days actually go</li>`,
    `<li>The band-delegation model, with the owner's guardrails</li>`,
    `<li>A one-week experiment you can run without software</li>`,
    `</ul>`,
    `<p style="margin:28px 0;"><a href="${blogUrl}" style="background:#0033ff; color:#ffffff; padding:12px 22px; border-radius:6px; text-decoration:none; font-size:14px; font-weight:600;">Read the full note</a></p>`,
    `<p style="font-size:13px; color:#555a65; line-height:1.6;">You are receiving this because your company is part of the growth programme conversation. Reply to this email to reach your Northwind partner directly.</p>`,
    `</div>`,
    `<div style="background:#f8f8f8; padding:16px 32px; font-size:12px; color:#9aa0ab;">Northwind &middot; Growth systems for mid-market manufacturers</div>`,
    `</div>`,
  ].join("");
}

export class CrmCampaignService {
  static async create(data: CreateCampaignPayload): Promise<ApiResult<CrmCampaign>> {
    await delay(500);
    const campaign: CrmCampaign = {
      id: nextId++,
      orgId: 1,
      name: data.name,
      kpiBasket: data.kpiBasket,
      kpiTopic: data.kpiTopic,
      subject: data.subject ?? null,
      blogUrl: data.blogUrl ?? null,
      filterCriteria: data.filterCriteria ?? null,
      status: "draft",
      sentAt: null,
      createdAt: new Date().toISOString(),
      _count: { recipients: 0, engagements: 0 },
    };
    campaigns.unshift(campaign);
    return { ...campaign };
  }

  static async list(
    filters?: CampaignListFilters
  ): Promise<ApiResult<{ items: CrmCampaign[]; total: number; page: number; perPage: number }>> {
    await delay();
    let rows = [...campaigns];
    if (filters?.status) rows = rows.filter((c) => c.status === filters.status);
    if (filters?.kpiBasket) rows = rows.filter((c) => c.kpiBasket === filters.kpiBasket);
    if (filters?.kpiTopic) rows = rows.filter((c) => c.kpiTopic === filters.kpiTopic);
    rows.sort((a, b) => b.id - a.id);

    const page = filters?.page && filters.page > 0 ? filters.page : 1;
    const perPage = filters?.limit && filters.limit > 0 ? filters.limit : 20;
    const total = rows.length;
    const items = rows.slice((page - 1) * perPage, page * perPage);
    return { items, total, page, perPage };
  }

  static async get(id: number): Promise<ApiResult<CrmCampaign>> {
    await delay();
    const row = campaigns.find((c) => c.id === id);
    if (!row) return { error: new ApiError("Campaign not found", 404) };
    return { ...row };
  }

  static async update(id: number, data: Partial<CreateCampaignPayload>): Promise<ApiResult<CrmCampaign>> {
    await delay(500);
    const row = campaigns.find((c) => c.id === id);
    if (!row) return { error: new ApiError("Campaign not found", 404) };
    if (data.name !== undefined) row.name = data.name;
    if (data.kpiBasket !== undefined) row.kpiBasket = data.kpiBasket;
    if (data.kpiTopic !== undefined) row.kpiTopic = data.kpiTopic;
    if (data.subject !== undefined) row.subject = data.subject ?? null;
    if (data.blogUrl !== undefined) row.blogUrl = data.blogUrl ?? null;
    if (data.filterCriteria !== undefined) row.filterCriteria = data.filterCriteria ?? null;
    return { ...row };
  }

  static async send(id: number): Promise<ApiResult<{ campaignId: number; recipientCount: number }>> {
    await delay(500);
    const row = campaigns.find((c) => c.id === id);
    if (!row) return { error: new ApiError("Campaign not found", 404) };
    if (row.status === "sent") return { error: new ApiError("Campaign already sent", 400) };

    const matched = matchContacts(row.filterCriteria);
    const recipientIds = matched.map((c) => c.id);
    recipientsByCampaign.set(id, recipientIds);

    // Mock-only: synthesize engagement for ~60% of recipients so the
    // analytics tab has data right after sending. Production engagement
    // arrives from real tracking events over the following days.
    const now = Date.now();
    const synthesized: MockEngagement[] = matched
      .filter((_, i) => i % 5 !== 4 && i % 3 !== 2)
      .map((c, i) => ({
        contactId: c.id,
        clickedAt: i % 2 === 0 ? new Date(now + (i + 1) * 3600_000).toISOString() : null,
        timeSpentSeconds: 40 + ((c.id * 37) % 300),
        scrollDepthPercent: 25 + ((c.id * 13) % 70),
        sectionsViewed: ["intro", "framework"].slice(0, 1 + (c.id % 2)),
      }));
    engagementsByCampaign.set(id, synthesized);

    row.status = "sent";
    row.sentAt = new Date().toISOString();
    row._count = { recipients: recipientIds.length, engagements: synthesized.length };
    row.clickedCount = synthesized.filter((e) => e.clickedAt).length;

    return { campaignId: id, recipientCount: recipientIds.length };
  }

  static async preview(id: number): Promise<ApiResult<CampaignPreview>> {
    await delay();
    const row = campaigns.find((c) => c.id === id);
    if (!row) return { error: new ApiError("Campaign not found", 404) };
    const recipientCount =
      row.status === "sent"
        ? (recipientsByCampaign.get(id) ?? []).length
        : matchContacts(row.filterCriteria).length;
    return {
      html: buildPreviewHtml(row),
      subject: row.subject || row.name,
      recipientCount,
    };
  }

  static async recipientCount(
    filterCriteria: Record<string, unknown>
  ): Promise<ApiResult<{ count: number }>> {
    await delay();
    return { count: matchContacts(filterCriteria).length };
  }

  static async analytics(
    id: number,
    filters?: Record<string, unknown>
  ): Promise<ApiResult<CampaignAnalytics>> {
    void filters; // the sandbox has no analytics sub-filters
    await delay();
    const row = campaigns.find((c) => c.id === id);
    if (!row) return { error: new ApiError("Campaign not found", 404) };

    const recipientIds = recipientsByCampaign.get(id) ?? [];
    const engagements = engagementsByCampaign.get(id) ?? [];
    const byContact = new Map(engagements.map((e) => [e.contactId, e]));

    const enriched: CampaignRecipient[] = recipientIds.map((contactId) => {
      const contact = contacts.find((c) => c.id === contactId);
      const e = byContact.get(contactId);
      return {
        contactId,
        contactName: contact?.name ?? `Contact ${contactId}`,
        contactEmail: contact?.email ?? "",
        companyId: contact?.companyId ?? null,
        clickedAt: e?.clickedAt ?? null,
        engagement: e
          ? {
              sectionsViewed: e.sectionsViewed,
              timeSpentSeconds: e.timeSpentSeconds,
              scrollDepthPercent: e.scrollDepthPercent,
            }
          : null,
        engagementScore: scoreOf(e?.clickedAt ?? null, e),
      };
    });
    enriched.sort((a, b) => b.engagementScore - a.engagementScore);

    const clickedCount = engagements.filter((e) => e.clickedAt).length;
    const totalRecipients = recipientIds.length;
    const avg = (xs: number[]) =>
      xs.length ? Math.round(xs.reduce((s, x) => s + x, 0) / xs.length) : 0;

    return {
      campaign: { ...row },
      summary: {
        totalRecipients,
        clickedCount,
        clickRate: totalRecipients > 0 ? Math.round((clickedCount / totalRecipients) * 100) : 0,
        avgTimeSeconds: avg(engagements.map((e) => e.timeSpentSeconds)),
        avgScrollPercent: avg(engagements.map((e) => e.scrollDepthPercent)),
        totalEngagements: engagements.length,
      },
      recipients: enriched,
    };
  }
}
