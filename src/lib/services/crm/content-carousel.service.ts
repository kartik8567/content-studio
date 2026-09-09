import { ApiError, delay, type ApiResult } from "@/lib/api/client";
import type { CarouselLayout, CarouselTheme } from "@/lib/content-studio/themes";
import { MOCK_AGENT } from "@/lib/mock/identity";
import fixtures from "@/data/carousels.json";

// Content Studio (Option 1) — carousel content library. MOCK: the production
// service calls /v3/platform/crm/content-carousels; here every method resolves
// from in-memory fixture state after a simulated delay. Class name and every
// method signature are copied 1:1 from production — do NOT change them.

export interface ContentFig {
  n: string;
  l: string;
}
export interface ContentStep {
  i: string;
  t: string;
  mark?: boolean;
}
export type ContentSlideType =
  | "cover"
  | "point"
  | "stat"
  | "figs"
  | "steps"
  | "reflect"
  | "cta"
  | "end";

export interface ContentSlide {
  no: number;
  type: ContentSlideType;
  surface: "navy" | "paper";
  kicker: string | null;
  headline: string | null;
  accent: string | null;
  body: string | null;
  source: string | null;
  figs?: ContentFig[];
  steps?: ContentStep[];
  cta?: { label: string };
}

export interface ContentCarousel {
  id: number;
  orgId: string;
  companyId: number | null;
  sourceRef: string | null;
  externalId: string;
  title: string;
  day: string;
  archetype: string;
  segment: string | null;
  slides: { slides: ContentSlide[] };
  theme: CarouselTheme | null;
  // Second visual axis, independent of theme. null renders `standard`.
  layout: CarouselLayout | null;
  status: string;
  platform: string | null;
  formatIg: boolean;
  formatLi: boolean;
  postDate: string | null;
  scheduledOnPlatform: boolean;
  // Permalink of the live post, one per platform, saved after publishing.
  // null = not posted there yet. Independent of `platform`, which is intent.
  postUrlIg: string | null;
  postUrlLi: string | null;
  // The post copy that ships with the slides. `hashtags` are stored bare —
  // lowercase, no leading #, no separators — and the # is added at render.
  caption: string | null;
  hashtags: string[];
  tags: unknown[];
  source: string | null;
  sortOrder: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  // Bin: when the carousel was deleted. null = live. Orthogonal to `status` —
  // binning never rewrites status, so a restore returns the carousel to the
  // lifecycle state it held.
  deletedAt: string | null;
}

export interface ContentCarouselFilters {
  status?: string;
  day?: string;
  archetype?: string;
  segment?: string;
  platform?: string;
  q?: string;
  page?: number;
  limit?: number;
}

// One CSV row (slide), keyed by the CSV header columns.
export type ImportRow = Record<string, string>;

export interface ImportResult {
  imported: number;
  created: number;
  updated: number;
  carousels: ContentCarousel[];
}

// Bulk writes report what actually landed rather than throwing on the first
// unwritable id, so a stale selection degrades to "9 of 10 updated".
export interface BulkUpdateResult {
  updated: number;
  skipped: number;
  carousels: ContentCarousel[];
}

export interface BulkRemoveResult {
  deleted: number;
  skipped: number;
}

export interface UpdateContentCarouselPayload {
  title?: string;
  day?: string;
  archetype?: string;
  segment?: string | null;
  status?: "draft" | "ready" | "scheduled" | "posted" | "archived";
  platform?: "instagram" | "linkedin" | "both" | null;
  formatIg?: boolean;
  formatLi?: boolean;
  postDate?: string | null;
  scheduledOnPlatform?: boolean;
  postUrlIg?: string | null;
  postUrlLi?: string | null;
  caption?: string | null;
  hashtags?: string[];
  tags?: unknown[];
  sortOrder?: number;
  slides?: { slides: ContentSlide[] };
  theme?: CarouselTheme | null;
  layout?: CarouselLayout | null;
}

// ── In-memory state (resets on refresh — by design) ─────────────────────────

const carousels: ContentCarousel[] = (
  fixtures.carousels as unknown as ContentCarousel[]
).map((c) => ({ ...c }));

let nextId = Math.max(...carousels.map((c) => c.id)) + 1;

// Bin retention. Production purges with a scheduled job; the mock has no
// background execution, so an expired row is simply invisible to every read.
export const BIN_RETENTION_DAYS = 30;
const DAY_MS = 86_400_000;

const isLive = (c: ContentCarousel): boolean => !c.deletedAt;

function isPurged(c: ContentCarousel): boolean {
  if (!c.deletedAt) return false;
  return Date.now() - new Date(c.deletedAt).getTime() > BIN_RETENTION_DAYS * DAY_MS;
}

const isBinned = (c: ContentCarousel): boolean => !!c.deletedAt && !isPurged(c);

// cover / reflect / cta / end render on the navy surface; the rest on paper.
// (Mirrors the backend import mapping.)
const NAVY_TYPES: ContentSlideType[] = ["cover", "reflect", "cta", "end"];
const str = (v: string | undefined | null): string | null =>
  v === undefined || v === null || v === "" ? null : String(v);

// One CSV row -> one slide object (the carousel template's slot model).
function buildSlide(r: ImportRow): ContentSlide {
  const type = String(r.slide_type || "point").trim() as ContentSlideType;
  const slide: ContentSlide = {
    no: parseInt(r.slide_no, 10) || 0,
    type,
    surface: NAVY_TYPES.includes(type) ? "navy" : "paper",
    kicker: str(r.kicker),
    headline: str(r.headline),
    accent: str(r.accent),
    body: str(r.body),
    source: str(r.source),
  };
  const extra = str(r.extra);
  if (extra && type === "figs") {
    // "28%|revenue/yr; 56%|profit/yr"
    slide.figs = extra
      .split(";")
      .map((s) => s.trim())
      .filter(Boolean)
      .map((part) => {
        const [n, l] = part.split("|").map((x) => (x || "").trim());
        return { n: n || "", l: l || "" };
      });
  } else if (extra && type === "steps") {
    // "01|text; 02|text"  (prefix ! on the index marks an "opening")
    slide.steps = extra
      .split(";")
      .map((s) => s.trim())
      .filter(Boolean)
      .map((part) => {
        const bits = part.split("|");
        let i = (bits.shift() || "").trim();
        let mark = false;
        if (i.startsWith("!")) {
          mark = true;
          i = i.slice(1);
        }
        return { i, t: bits.join("|").trim(), mark };
      });
  } else if (extra && type === "cta") {
    slide.cta = { label: extra };
  }
  return slide;
}

function groupByCarousel(rows: ImportRow[]): Map<string, ImportRow[]> {
  const map = new Map<string, ImportRow[]>();
  for (const r of rows) {
    const key = String(r.carousel_id).trim();
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(r);
  }
  return map;
}

// The columns update() will write. Hoisted out of update()'s body so
// bulkUpdate() writes exactly the same set — one whitelist, two callers.
// `postDate` is not in it: it is normalised to an ISO string separately.
const UPDATABLE_FIELDS = [
  "title",
  "day",
  "archetype",
  "segment",
  "status",
  "platform",
  "formatIg",
  "formatLi",
  "scheduledOnPlatform",
  "postUrlIg",
  "postUrlLi",
  "caption",
  "hashtags",
  "tags",
  "sortOrder",
  "slides",
  "theme",
  "layout",
] as const;

function applyPatch(row: ContentCarousel, payload: UpdateContentCarouselPayload): void {
  for (const f of UPDATABLE_FIELDS) {
    if (payload[f] !== undefined) {
      (row as unknown as Record<string, unknown>)[f] = payload[f];
    }
  }
  if (payload.postDate !== undefined) {
    row.postDate = payload.postDate ? new Date(payload.postDate).toISOString() : null;
  }
  row.updatedAt = new Date().toISOString();
}

// A copy may not reuse the original's externalId: import() matches on it, so a
// shared id means the next CSV re-import silently overwrites the copy. Walk
// "-copy", "-copy-2", "-copy-3"… past every row, binned ones included.
function nextExternalId(externalId: string): string {
  const taken = new Set(carousels.map((c) => c.externalId));
  const base = `${externalId}-copy`;
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}

// Same idea for the human-facing name, so duplicating three times does not
// produce three rows called "X (copy)".
function nextTitle(title: string): string {
  const taken = new Set(carousels.map((c) => c.title));
  const base = `${title} (copy)`;
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${title} (copy ${n})`)) n += 1;
  return `${title} (copy ${n})`;
}

export class CrmContentCarouselService {
  static async list(
    filters?: ContentCarouselFilters
  ): Promise<ApiResult<{ items: ContentCarousel[]; total: number; page: number; perPage: number }>> {
    await delay();
    // Binned carousels are invisible to the library, every status filter and
    // the schedule calendar — they exist only through listBin().
    let rows = carousels.filter(isLive);
    // Default (active) library excludes archived; an explicit status filter
    // (incl. 'archived') is honoured — same as the backend.
    if (filters?.status) rows = rows.filter((c) => c.status === filters.status);
    else rows = rows.filter((c) => c.status !== "archived");
    if (filters?.day) rows = rows.filter((c) => c.day === filters.day);
    if (filters?.archetype) rows = rows.filter((c) => c.archetype === filters.archetype);
    if (filters?.segment) rows = rows.filter((c) => c.segment === filters.segment);
    if (filters?.platform) rows = rows.filter((c) => c.platform === filters.platform);
    if (filters?.q) {
      const q = filters.q.toLowerCase();
      rows = rows.filter((c) => c.title.toLowerCase().includes(q));
    }
    rows.sort((a, b) => a.sortOrder - b.sortOrder || b.id - a.id);

    const page = filters?.page && filters.page > 0 ? filters.page : 1;
    const perPage = filters?.limit && filters.limit > 0 ? filters.limit : 20;
    const total = rows.length;
    const items = rows.slice((page - 1) * perPage, page * perPage);
    return { items, total, page, perPage };
  }

  static async get(id: number): Promise<ApiResult<ContentCarousel>> {
    await delay();
    const row = carousels.find((c) => c.id === id && isLive(c));
    if (!row) return { error: new ApiError("Carousel not found", 404) };
    return { ...row };
  }

  static async import(rows: ImportRow[], source?: string): Promise<ApiResult<ImportResult>> {
    await delay(500);
    const groups = groupByCarousel(rows);
    const out: ContentCarousel[] = [];
    let created = 0;
    let updated = 0;

    for (const [externalId, group] of groups) {
      const first = group[0];
      const slides = group
        .slice()
        .sort((a, b) => (Number(a.slide_no) || 0) - (Number(b.slide_no) || 0))
        .map(buildSlide);

      const content = {
        companyId: first.company_id ? parseInt(first.company_id, 10) : null,
        sourceRef: str(first.source_ref),
        title: str(first.carousel_title) || externalId,
        day: str(first.day) || "",
        archetype: str(first.archetype) || "",
        segment: str(first.segment),
        slides: { slides },
        source: source || null,
      };

      // Match binned rows too, so externalId stays unique: re-importing a
      // binned carousel lifts it out of the bin rather than creating a
      // duplicate. A purged row is logically gone and is skipped.
      const existing = carousels.find((c) => c.externalId === externalId && !isPurged(c));
      if (existing) {
        // Re-import is idempotent; status/platform/schedule are untouched.
        Object.assign(existing, content, {
          deletedAt: null,
          updatedAt: new Date().toISOString(),
        });
        updated += 1;
        out.push(existing);
      } else {
        const row: ContentCarousel = {
          id: nextId++,
          orgId: "org-demo-1",
          externalId,
          ...content,
          theme: null,
          layout: null,
          status: "draft",
          platform: null,
          formatIg: true,
          formatLi: true,
          postDate: null,
          scheduledOnPlatform: false,
          postUrlIg: null,
          postUrlLi: null,
          caption: null,
          hashtags: [],
          tags: [],
          sortOrder: carousels.length + 1,
          createdBy: MOCK_AGENT.uid,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          deletedAt: null,
        };
        carousels.unshift(row);
        created += 1;
        out.push(row);
      }
    }

    return { imported: out.length, created, updated, carousels: out.map((c) => ({ ...c })) };
  }

  static async update(
    id: number,
    payload: UpdateContentCarouselPayload
  ): Promise<ApiResult<ContentCarousel>> {
    await delay(500);
    const row = carousels.find((c) => c.id === id && isLive(c));
    if (!row) return { error: new ApiError("Carousel not found", 404) };

    applyPatch(row, payload);
    return { ...row };
  }

  /** Move a carousel to the bin (soft delete). Recoverable for
   *  BIN_RETENTION_DAYS via restore(); production purges on a schedule. */
  static async remove(id: number): Promise<ApiResult<{ success: boolean }>> {
    await delay(500);
    const row = carousels.find((c) => c.id === id && isLive(c));
    if (!row) return { error: new ApiError("Carousel not found", 404) };
    row.deletedAt = new Date().toISOString();
    return { success: true };
  }

  /** Carousels currently in the bin, most recently deleted first. */
  static async listBin(): Promise<
    ApiResult<{ items: ContentCarousel[]; total: number; page: number; perPage: number }>
  > {
    await delay();
    const items = carousels
      .filter(isBinned)
      .sort((a, b) => (b.deletedAt ?? "").localeCompare(a.deletedAt ?? ""))
      .map((c) => ({ ...c }));
    return { items, total: items.length, page: 1, perPage: items.length };
  }

  /** Lift a carousel out of the bin; its status is unchanged by the round trip. */
  static async restore(id: number): Promise<ApiResult<ContentCarousel>> {
    await delay(500);
    const row = carousels.find((c) => c.id === id && isBinned(c));
    if (!row) return { error: new ApiError("Carousel not found in the bin", 404) };
    row.deletedAt = null;
    row.updatedAt = new Date().toISOString();
    return { ...row };
  }

  /** Delete a binned carousel for good, ahead of the retention window. */
  static async purge(id: number): Promise<ApiResult<{ success: boolean }>> {
    await delay(500);
    const idx = carousels.findIndex((c) => c.id === id && isBinned(c));
    if (idx === -1) return { error: new ApiError("Carousel not found in the bin", 404) };
    carousels.splice(idx, 1);
    return { success: true };
  }

  /** Apply one patch to many carousels in a single round trip. Best-effort:
   *  ids that are missing or binned are skipped, not failed, and `updated` is
   *  the count actually written — see open question 2 in the spec. */
  static async bulkUpdate(
    ids: number[],
    payload: UpdateContentCarouselPayload
  ): Promise<ApiResult<BulkUpdateResult>> {
    await delay(500);
    if (!ids.length) return { error: new ApiError("No carousels selected", 400) };

    const touched: ContentCarousel[] = [];
    for (const id of ids) {
      const row = carousels.find((c) => c.id === id && isLive(c));
      if (!row) continue;
      applyPatch(row, payload);
      touched.push({ ...row });
    }
    return { updated: touched.length, skipped: ids.length - touched.length, carousels: touched };
  }

  /** Move many carousels to the bin at once. Same soft delete as remove(). */
  static async bulkRemove(ids: number[]): Promise<ApiResult<BulkRemoveResult>> {
    await delay(500);
    if (!ids.length) return { error: new ApiError("No carousels selected", 400) };

    const now = new Date().toISOString();
    let deleted = 0;
    for (const id of ids) {
      const row = carousels.find((c) => c.id === id && isLive(c));
      if (!row) continue;
      row.deletedAt = now;
      deleted += 1;
    }
    return { deleted, skipped: ids.length - deleted };
  }

  /** Copy a carousel as a fresh draft. The creative work carries (slides,
   *  palette, layout, caption, hashtags, targeting); everything that records an
   *  OUTCOME resets — status, post date, platform scheduling flag, permalinks —
   *  because the copy has not been anywhere yet. */
  static async duplicate(id: number): Promise<ApiResult<ContentCarousel>> {
    await delay(500);
    const src = carousels.find((c) => c.id === id && isLive(c));
    if (!src) return { error: new ApiError("Carousel not found", 404) };

    const now = new Date().toISOString();
    const copy: ContentCarousel = {
      ...src,
      id: nextId++,
      externalId: nextExternalId(src.externalId),
      title: nextTitle(src.title),
      // Deep-copy the slides: a shared reference would make an edit to the copy
      // rewrite the original.
      slides: { slides: src.slides.slides.map((s) => ({ ...s })) },
      hashtags: [...src.hashtags],
      tags: [...src.tags],
      status: "draft",
      postDate: null,
      scheduledOnPlatform: false,
      postUrlIg: null,
      postUrlLi: null,
      // The copy did not come from a CSV; keeping the original's filename here
      // would misreport its provenance.
      source: null,
      sortOrder: Math.max(0, ...carousels.map((c) => c.sortOrder)) + 1,
      createdBy: MOCK_AGENT.uid,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    carousels.unshift(copy);
    return { ...copy };
  }
}
