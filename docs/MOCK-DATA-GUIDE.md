# MOCK-DATA-GUIDE — fixture schemas

Three fixture files under `src/data/`. Services copy them into in-memory state on module load; mutations edit that state and reset on refresh. All enum values are **snake_case** where multi-word. Keep every consistency rule at the bottom of each section — services and pages assume them.

---

## 1. `carousels.json`

One key: `carousels` — an **array of ContentCarousel**.

```jsonc
{
  "carousels": [
    {
      "id": 1,                          // number, unique
      "orgId": "org-demo-1",            // string (fixed in this sandbox)
      "companyId": 101,                 // number | null — optional link to a company
      "sourceRef": "hc-briefs/2026-08/engine.md",  // string | null — where the copy came from
      "externalId": "mon-engine-oee-leak",  // string, unique — CSV carousel_id; import upserts on this
      "title": "The Rs 2.4 Crore Leak on Your Shop Floor",
      "day": "Mon",                     // "Mon" | "Tue" | "Wed" | "Thu" | "Fri"
      "archetype": "engine",            // "engine" | "market" | "moat" | "growth" | "workflow"
      "segment": "precision-machining", // string | null — audience segment slug
      "slides": { "slides": [ /* ContentSlide[], see below */ ] },
      "theme": "blue",                  // "blue" | "emerald" | "violet" | "amber" | "rose" | "slate" | null (null renders blue)
      "status": "posted",               // "draft" | "ready" | "scheduled" | "posted" | "archived"
      "platform": "both",               // "instagram" | "linkedin" | "both" | null
      "formatIg": true,                 // boolean — 4:5 export enabled
      "formatLi": true,                 // boolean — 1:1 export enabled
      "postDate": "2026-08-03T00:00:00.000Z",  // ISO string | null — drives the schedule calendar
      "scheduledOnPlatform": true,      // boolean — manually ticked once queued in the platform tool
      "tags": [],                       // unknown[] — free-form, unused by current UI
      "source": "carousels-2026-08-week1.csv",  // string | null — import filename
      "sortOrder": 1,                   // number — list sort (asc), ties broken by id desc
      "createdBy": "12",                // string uid — use MOCK_AGENT.uid
      "createdAt": "2026-07-28T06:10:00.000Z",
      "updatedAt": "2026-08-03T09:00:00.000Z"
    }
  ]
}
```

### ContentSlide

```jsonc
{
  "no": 1,               // number — 1-based position; viewer sorts by import order
  "type": "cover",       // "cover" | "point" | "stat" | "figs" | "steps" | "reflect" | "cta" | "end"
  "surface": "navy",     // "navy" | "paper" — MUST be navy for cover/reflect/cta/end, paper for the rest
  "kicker": "Operating Engine",  // string | null — eyebrow label, top-left rail
  "headline": "...",     // string | null — main text (the big number for "stat")
  "accent": "...",       // string | null — substring of headline rendered in the palette accent
                         //   for "stat": the unit suffix (e.g. "%", "days")
  "body": "...",         // string | null — supporting copy
  "source": "...",       // string | null — citation line
  "figs": [ { "n": "38 hrs", "l": "setup / month" } ],   // only type "figs": value + label pairs; last one renders accented
  "steps": [ { "i": "01", "t": "text", "mark": false } ], // only type "steps": index, text, mark=true renders the index dark
  "cta": { "label": "Book the diagnostic" }               // only type "cta": button label
}
```

**Consistency rules**
- `externalId` unique; import matches on it.
- `surface` must follow the type rule above (the importer derives it; hand-edited fixtures must match).
- Statuses `scheduled` and `posted` should have a `postDate`; `draft`/`ready` normally `null`.
- `postDate` weekday should agree with `day` (Mon carousel on a Monday).
- `accent` must be an exact substring of `headline` or it silently won't highlight.
- Keep every status represented in the file so every filter shows something.

**Adding a carousel:** next `id`, unique `externalId`, unique `sortOrder`, 3–8 slides starting with a `cover` and ending with an `end`.

### CSV import shape (what the Import button parses)

One row per slide. Headers: `carousel_id, carousel_title, day, archetype, segment, company_id, source_ref, slide_no, slide_type, kicker, headline, accent, body, source, extra`.
`extra` encodes per-type payloads: figs `"38 hrs|setup / month; 9%|rework"`, steps `"01|text; !02|marked text"` (leading `!` sets `mark`), cta = the button label. New carousels arrive as `status: "draft"`.

---

## 2. `campaigns.json`

Four keys: `campaigns`, `contacts`, `recipients`, `engagements`.

### `campaigns` — array of CrmCampaign

```jsonc
{
  "id": 1,                    // number, unique
  "orgId": 1,                 // number (fixed)
  "name": "July 2026 - Lead Generation",
  "kpiBasket": "revenue",     // "revenue" | "growth" | "operations"
  "kpiTopic": "lead_generation",  // revenue: lead_generation | sales_conversion
                                  // growth: csat_nps | upselling | cross_selling
                                  // operations: quality | tat | pat_margins
  "subject": "...",           // string | null — email subject; null falls back to name
  "blogUrl": "/blog/lead-generation-engine",  // string | null — tracked CTA target
  "filterCriteria": {         // Record | null — null = all contacts
    "currentMainStage": ["lead", "mql"],  // string[] — lifecycle stages (any-of)
    "poolStatus": "allocated",            // string — exact match
    "tags": ["export"],                   // string[] — any overlap with contact tags
    "assignedTo": "12"                    // string — exact match
  },
  "status": "sent",           // "draft" | "sent"
  "sentAt": "2026-07-21T09:30:00.000Z",  // ISO | null — null while draft
  "createdAt": "2026-07-18T06:00:00.000Z",
  "_count": { "recipients": 5, "engagements": 4 },  // list-card counters
  "clickedCount": 3           // optional — number of recipients with clickedAt
}
```

### `contacts` — array (mock-only pool the audience filters resolve against)

```jsonc
{
  "id": 201,                        // number, unique
  "name": "Ramesh Iyer",
  "email": "ramesh.iyer@suvarnagears.example",  // fictional .example domains only
  "companyId": 101,                 // number | null
  "companyName": "Suvarna Gears Pvt Ltd",
  "currentMainStage": "sql",        // subscriber | contact | lead | mql | sql | opportunity | customer | evangelist
  "poolStatus": "allocated",        // unallocated | allocated | dialled | follow_up | terminal | dnd | high_value
  "tags": ["machining", "export"],  // string[]
  "assignedTo": "12"                // string uid | null
}
```

### `recipients` — object keyed by campaign id (string)

```jsonc
"recipients": { "1": [201, 202, 203, 204, 205] }   // contact ids the campaign was sent to
```
Keyed object, not an array — the service looks it up by campaign id. Only **sent** campaigns have an entry.

### `engagements` — object keyed by campaign id (string)

```jsonc
"engagements": {
  "1": [
    {
      "contactId": 201,                    // must be in recipients for that campaign
      "clickedAt": "2026-07-21T14:05:00.000Z",  // ISO | null
      "timeSpentSeconds": 300,
      "scrollDepthPercent": 92,            // 0-100
      "sectionsViewed": ["intro", "framework", "case-study", "cta"]
    }
  ]
}
```

**Consistency rules**
- `_count.recipients` == `recipients[id].length`; `_count.engagements` == `engagements[id].length`; `clickedCount` == rows with non-null `clickedAt`.
- Every `engagements` contactId appears in that campaign's `recipients`.
- A **sent** campaign's `filterCriteria`, applied to `contacts`, should reproduce its `recipients` list (that is how `send` works at runtime).
- Engagement score is derived, never stored: +1 click, +2 time > 120s, +3 scroll > 60%.
- Dates: `createdAt` < `sentAt` < `clickedAt`.

**Adding a contact:** next id in the 2xx range, pick a stage and pool status that keep every enum represented, fictional company + `.example` email.

---

## 3. `content-identity.json`

One key: `rows` — an **array of ContentIdentityRow** (flat; the service filters by offering + element and sorts by version desc).

```jsonc
{
  "id": 301,                 // number, unique
  "orgId": "org-demo-1",
  "offeringId": 1,           // number — offering scope (1 = Operator Growth Program)
  "elementKey": "brand_voice",  // brand_voice | vocabulary | messaging_pillars | personas | pains_objections | story_bank
  "content": { /* element-specific shape — see CONTENT_IDENTITY_TEMPLATES in the service */ },
  "vLevel": "V5",            // fixed
  "status": "active",        // "active" (highest version) | "superseded" (older versions)
  "version": 2,              // per offering+element, starts at 1
  "updatedAt": "2026-07-15T10:30:00.000Z"
}
```

**Consistency rules**
- Exactly one `active` row per (offeringId, elementKey); every lower version is `superseded`.
- `content` must follow that element's template shape (`CONTENT_IDENTITY_TEMPLATES` in `content-identity.service.ts`).
- `configuredOfferingIds()` counts offerings with a `brand_voice` row — a new offering becomes "configured" only once brand_voice exists.
- Upsert at runtime inserts version `max+1` and marks the rest superseded; mirror that when hand-adding versions.
