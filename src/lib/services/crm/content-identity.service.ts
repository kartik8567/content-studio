import { delay, type ApiResult } from "@/lib/api/client";
import fixtures from "@/data/content-identity.json";

/**
 * Content-identity (expression) layer. MOCK: production stores the six points
 * as offering-scoped CrmScenario elements behind /v3/platform/crm/scenarios;
 * here they live in in-memory fixture state. Reads return rows ordered
 * version desc — the active record is [0]; writes bump version per element.
 * Class name, constants and every method signature are copied 1:1 from
 * production — do NOT change them.
 */

export const CONTENT_IDENTITY_ELEMENTS = [
  "brand_voice",
  "vocabulary",
  "messaging_pillars",
  "personas",
  "pains_objections",
  "story_bank",
] as const;

export type ContentIdentityElementKey = (typeof CONTENT_IDENTITY_ELEMENTS)[number];

export const CONTENT_IDENTITY_LABELS: Record<ContentIdentityElementKey, string> = {
  brand_voice: "Brand Voice & Register",
  vocabulary: "Vocabulary & Framework Lexicon",
  messaging_pillars: "Messaging Pillars",
  personas: "Personas",
  pains_objections: "Owned Pains & Objections",
  story_bank: "Proof / Story Bank",
};

export const CONTENT_IDENTITY_HINTS: Record<ContentIdentityElementKey, string> = {
  brand_voice: "How the brand sounds: tone, do/don't, register rules, forbidden words and patterns.",
  vocabulary: "Controlled terminology (preferred vs avoid), banned terms, and the named-framework lexicon.",
  messaging_pillars: "3–5 pillars: the claims content repeatedly makes, each tied to proof.",
  personas: "Who you write to: the job, pains, triggers, and the language to use or avoid.",
  pains_objections: "The pains you own and the objections you answer, each with a rebuttal and a proof tag.",
  story_bank: "Reusable proof: cases, stats, and founder stories with headline, detail, source, and channels.",
};

// Per-element starter scaffolds, shown when an element has no record yet.
export const CONTENT_IDENTITY_TEMPLATES: Record<ContentIdentityElementKey, unknown> = {
  brand_voice: {
    toneDescriptors: [],
    stance: "",
    doList: [],
    dontList: [],
    registerRules: [],
    forbiddenPatterns: { words: [], phrases: [], structures: [] },
    lengthNorms: "",
    source: "",
  },
  vocabulary: {
    preferredTerms: [{ term: "", useInstead: "" }],
    bannedTerms: [],
    frameworks: [{ name: "", group: "" }],
    source: "",
  },
  messaging_pillars: {
    pillars: [
      { name: "", claim: "", whyItMatters: "", proofTags: [], exampleAngle: "" },
    ],
    source: "",
  },
  personas: {
    personas: [
      { name: "", role: "", theJob: "", pains: [], triggers: [], language: [], say: [], avoid: [] },
    ],
    source: "",
  },
  pains_objections: {
    ownedPains: [],
    objections: [{ objection: "", rebuttal: "", proofTag: "" }],
    source: "",
  },
  story_bank: {
    stories: [
      { type: "case", headline: "", detail: "", source: "", tags: [], channels: [] },
    ],
    source: "",
  },
};

export interface ContentIdentityRow {
  id: number;
  orgId: string;
  offeringId: number;
  elementKey: ContentIdentityElementKey;
  content: unknown;
  vLevel: string;
  status: string;
  version: number;
  updatedAt: string;
}

export interface UpsertContentIdentityPayload {
  offeringId: number;
  elementKey: ContentIdentityElementKey;
  content: unknown;
}

// ── In-memory state (resets on refresh — by design) ─────────────────────────

const rows: ContentIdentityRow[] = (
  fixtures.rows as unknown as ContentIdentityRow[]
).map((r) => ({ ...r }));

let nextId = Math.max(...rows.map((r) => r.id)) + 1;

export class CrmContentIdentityService {
  /** Returns the active (highest-version) record for an element, or null. */
  static async getElement(
    offeringId: number,
    elementKey: ContentIdentityElementKey
  ): Promise<ApiResult<ContentIdentityRow | null>> {
    await delay();
    const matches = rows
      .filter((r) => r.offeringId === offeringId && r.elementKey === elementKey)
      .sort((a, b) => b.version - a.version);
    return matches[0] ? { ...matches[0] } : null;
  }

  static async upsertElement(
    payload: UpsertContentIdentityPayload
  ): Promise<ApiResult<ContentIdentityRow>> {
    await delay(500);
    const existing = rows
      .filter(
        (r) => r.offeringId === payload.offeringId && r.elementKey === payload.elementKey
      )
      .sort((a, b) => b.version - a.version);
    for (const r of existing) r.status = "superseded";
    const row: ContentIdentityRow = {
      id: nextId++,
      orgId: "org-demo-1",
      offeringId: payload.offeringId,
      elementKey: payload.elementKey,
      content: payload.content,
      vLevel: "V5",
      status: "active",
      version: (existing[0]?.version ?? 0) + 1,
      updatedAt: new Date().toISOString(),
    };
    rows.unshift(row);
    return { ...row };
  }

  /** Offering IDs that already have a brand_voice element — used to default the
   * page to a populated offering instead of opening on an empty one. */
  static async configuredOfferingIds(): Promise<ApiResult<number[]>> {
    await delay();
    return Array.from(
      new Set(rows.filter((r) => r.elementKey === "brand_voice").map((r) => r.offeringId))
    );
  }
}
