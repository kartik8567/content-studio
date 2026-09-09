# feature-carousel-captions

## Goal & Impact

The carousel is generated from a CSV and rendered through an approved
template, so the artwork is governed. The caption is not. It gets typed into
the platform composer at post time, from memory, by whoever is publishing —
so it is never reviewed, never reused, and never stored anywhere the CRM can
see. For a library that ships five carousels a week, the single highest-reach
piece of copy in the module is the only piece with no record.

This feature gives each carousel a caption and a hashtag set, stored on the
carousel and edited on its detail page, with the platform's real limits shown
live and one-click copy at post time. The agent writes the caption while
looking at the slides instead of reconstructing it later, a reviewer can read
it before the post goes out, and the hashtags stop being retyped from memory.

Suggested and banned hashtags come from the **content-identity vocabulary
element** — the layer that already exists to govern how the brand writes. Its
`preferredTerms` and `frameworks` become suggestions; its `bannedTerms` are
refused. That turns content identity from a stored document into something
that actually constrains a post.

## UI Changes

**`/content-studio/[carouselId]`** — a new full-width **Caption** card between
the Schedule/Post links row and the slide viewer, so caption and slides are
visible in one scroll.

- A textarea for the caption.
- A live counter reading `composed / limit · platform`. The counter measures
  the **composed** text — caption, blank line, hashtag block — because both
  platforms count hashtags against the caption limit. It turns `text-error`
  over the limit but does not block saving; an over-length draft is still a
  draft worth keeping.
- Hashtag chips with an inline add field. Enter, comma or space commits a tag;
  Backspace on an empty field removes the last one; each chip has an `×`.
- A **Suggested** row of one-tap chips, derived from the carousel's archetype
  and segment plus the content-identity vocabulary.
- A dirty indicator (`Unsaved changes` / `Saved`), a **Copy** button that puts
  the composed caption on the clipboard, and a **Save** button.

The caption saves on an explicit Save rather than on change: every mutation is
a 500ms round trip in the mock and a real POST in production, and a textarea
firing one per keystroke is not a pattern that should reach the merge.

DaisyUI components used: `textarea textarea-bordered`, `input input-xs
input-bordered`, `badge badge-sm` (`badge-ghost` / `badge-warning`), `btn
btn-xs` (`btn-primary` / `btn-outline` / `btn-ghost`). Icons: lucide `Hash`,
`Plus`, `Copy`, `X`.

```
┌─ Caption ──────────────────────────── 1,284 / 2,200 · Instagram ─┐
│ ┌──────────────────────────────────────────────────────────────┐ │
│ │ Most 40-crore machine shops lose a mid-size order book…      │ │
│ └──────────────────────────────────────────────────────────────┘ │
│ HASHTAGS 5 / 30                                                  │
│ [#operatingengine ×] [#shopfloor ×] [#precisionmachining ×] [ + ]│
│ SUGGESTED  [+ #moat] [+ #toolroom] [+ #hiddenchampion]           │
│ Unsaved changes                            [Copy]  [Save]        │
└──────────────────────────────────────────────────────────────────┘
```

## Mock Data Schema

Two new fields on `ContentCarousel`:

| Field | Type | Meaning |
|---|---|---|
| `caption` | `string \| null` | The post copy. `null` = not written yet. |
| `hashtags` | `string[]` | Tags **stored bare**: lowercase, no leading `#`, no separators. |

Consistency rules:

- **Hashtags are stored bare and normalised.** `toHashtag()` lowercases and
  strips everything that is not `a-z0-9`, so `"#NicheLeaders"`,
  `"niche leaders"` and `"nicheleaders"` all store as `nicheleaders`.
  The `#` is added at render and at compose time only. `toHashtag` is
  idempotent, so a stored tag re-normalises to itself — that is the invariant
  the fixture test asserts.
- **No duplicates within a carousel**, enforced on add.
- **No hashtag may be a banned term** from the vocabulary element. Banned terms
  are normalised through the same `toHashtag`, so `"digital transformation"`
  blocks `#digitaltransformation`. Adding one is refused with the reason; a tag
  that was already stored before a term was banned renders as a
  `badge-warning` chip rather than disappearing.
- **Limits are per platform and the tighter one binds.** Instagram 2,200
  characters / 30 tags; LinkedIn 3,000 / 30. A carousel set to `both` or with
  no platform is measured against Instagram's 2,200. The LinkedIn hashtag cap
  of 30 is a working convention, not a platform hard limit — LinkedIn does not
  publish one.
- Limits are **advisory in the mock**: over-limit content warns but still
  saves. If production wants them enforced, that is a server-side validation
  decision, not a UI one.
- `caption` and `hashtags` are independent of `status` — copy is written before
  publishing, which is the point.
- Fixtures: all 8 rows carry both fields. Carousels 1, 2, 3, 5 and 6 have real
  captions and tags; the two `draft` rows (4, 7) and the binned `ready` row (8)
  are `null` / `[]`, so the empty state has data too. Every fixture caption
  fits its own platform limit and every fixture hashtag survives
  `toHashtag` unchanged — both are asserted.
- `import()` defaults `caption` to `null` and `hashtags` to `[]`.

## Feasibility

| What the feature needs | Exists today as | Or: REQUIRES BACKEND |
|---|---|---|
| Caption text per carousel | — | **REQUIRES BACKEND: nullable `caption` text column + serializer field** |
| Hashtags per carousel | — | **REQUIRES BACKEND: `hashtags` column (`text[]`, or JSON to match the existing `tags` column's shape) + serializer field** |
| Saving both | `CrmContentCarouselService.update()` + `useUpdateContentCarousel()` — both fields added to the payload type and the update whitelist | **REQUIRES BACKEND: `caption` / `hashtags` accepted on `UpdateContentCarouselPayload`** |
| Suggested + banned hashtags | `CrmContentIdentityService.getElement(offeringId, "vocabulary")` + `useContentIdentityElement()` — both already mocked, both used unchanged | — |
| Character and tag counting | `src/lib/content-studio/caption.ts`, client-side | — |
| Copy to clipboard | `navigator.clipboard.writeText` — browser API, no network | — |
| **AI-drafted captions from the slides** | — | Out of bounds as a frontend feature: rail 3 forbids LLM calls from the browser. Production shape is start-a-job then poll a status endpoint, exactly as the existing AI generation flows do. This card is where the drafted caption would land, so the UI does not change — only where the text comes from. |
| Per-platform caption variants | — | Not built. One caption per carousel, per the brief. If IG and LI need different copy it is two more columns and a tab strip, and it should be decided before the columns land, not after. |
| Captions arriving in the CSV | `import()` sets both empty | REQUIRES BACKEND: optional `caption` / `hashtags` columns on the import endpoint. Worth doing — the copy is already written in Claude Code alongside the slides, so this is the natural place for it to enter. |
| Hashtag performance data | — | REQUIRES BACKEND: no engagement data exists per carousel today (campaigns have it, carousels do not). Ranking suggestions by reach needs that pipeline first. |

**Open questions for triage:**

1. **`text[]` or JSON for `hashtags`?** The existing `tags` column on this table
   is `unknown[]` in the type and unused by the UI. If `tags` is already a JSON
   array, `hashtags` should match it rather than introduce a second convention.
   Worth checking whether `hashtags` should just *be* `tags`.
2. **One caption or one per platform?** Shipped as one, per the brief. Real IG
   and LinkedIn captions diverge a lot in register and length, so this is worth
   settling before the column exists.
3. **Should over-limit content be blocked from saving?** Currently it warns.
   Blocking is a server-side validation decision.
4. **Is Instagram's 2,200 the right binding limit for a `both` carousel?**
   The alternative is per-platform counters shown side by side, which is only
   worth building if question 2 lands on two captions.
5. **Should the caption be locked once a post link exists?** Same question the
   social-links spec raises from the other side — see
   `feature-carousel-social-links.md`, open question 3.

## Files Touched

| File | Change |
|---|---|
| `src/lib/content-studio/caption.ts` | **New** — `CAPTION_PLATFORMS`, `captionLimitsFor`, `toHashtag`, `composeCaption`, `composedLength`, `suggestHashtags`, `bannedHashtags` |
| `src/components/crm/content-studio/CaptionEditor.tsx` | **New** — the Caption card |
| `src/lib/services/crm/content-carousel.service.ts` | `caption` / `hashtags` on `ContentCarousel` and `UpdateContentCarouselPayload`; added to the `update()` whitelist; `import()` defaults them |
| `src/app/content-studio/[carouselId]/page.tsx` | `CaptionEditor` rendered between the schedule row and the viewer, keyed by carousel id |
| `src/data/carousels.json` | Both fields on all 8 rows; captions and tags on 1, 2, 3, 5, 6 |

## As built — deltas from the plan above

- Suggestions are sourced from the vocabulary element **and** a small
  archetype map in `caption.ts`, not from the vocabulary alone — the vocabulary
  has no per-archetype terms, so a moat carousel and a growth carousel would
  otherwise get identical suggestions. The archetype map is content, not
  visual values, and is hoisted to module level per the constants rule.
- Framework names carry a parenthetical gloss (`"Three Gates (own-product
  readiness)"`). Only the part before the bracket becomes a tag, so
  `#threegates`, not `#threegatesownproductreadiness`.
- Suggestions shorter than three characters are dropped, and the list is capped
  at 8 so the row does not wrap into the slide viewer.
- Space commits a hashtag alongside Enter and comma, because a hashtag cannot
  contain one anyway — typing a space is unambiguous intent to start the next
  tag.
- The counter measures the composed text rather than the textarea, which is the
  one detail that makes the number trustworthy. A caption at 2,150 characters
  with 10 hashtags is over Instagram's limit, and a textarea-only counter would
  read 2,150 / 2,200 and say it is fine.
- `CaptionEditor` is mounted with `key={carousel.id}` — without it, moving
  between two carousels reuses the component and carries the previous
  carousel's unsaved caption into the next record.
- Verified: **75 assertions across both features of this branch, all passing.**
  This feature's share covers limit selection across all four platform values,
  `toHashtag` normalising and idempotency, compose/length behaviour,
  suggestion sourcing (archetype, segment, preferred terms, framework names),
  banned-term exclusion, already-chosen exclusion, uniqueness, the service
  round trip through `update()` and `get()`, `import()` defaults, and six
  fixture-consistency rules — bare/normalised tags, no banned tag, composed
  captions inside their platform limit, tag counts inside the cap, no tags
  without a caption, and drafts starting empty.
- **Browser pass complete.** Verified by Kartik on localhost 2026-08-21.
  Definition of Done items 2–4 — every affected route walked, the caption and
  hashtag mutations exercised end to end, console clean — confirmed against
  the running sandbox, including the clipboard write, which cannot be
  exercised outside a real browser.

**Merge note:** no class name, method signature, hook name or `queryKey`
changes. `useContentIdentityElement` is consumed exactly as declared. The two
schema additions are proposals per the project rules and are listed in the
Feasibility table, not assumed.
