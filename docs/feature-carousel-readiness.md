# feature-carousel-readiness

## Goal & Impact

Content Studio can now hold a carousel's slides, palette, schedule, caption,
hashtags and permalinks — but nothing tells an agent whether a given carousel
is actually *safe to post*. The failure is silent and expensive: a carousel
goes out with the caption still empty, or with a hashtag the brand banned, or
sits at `scheduled` three days past its own post date because nobody re-read
the calendar. Every one of those is knowable from data the record already
carries; today a human has to know to look.

This feature turns those rules into a **pre-flight check that runs on every
carousel, all the time**. The detail page gets a Readiness card: a score, a
verdict (`blocked` / `needs work` / `ready`), and the checks themselves as a
list — what passed, what is a blocker, what is only a warning, each with the
one sentence that says how to clear it. The library grid gets the same verdict
as a dot on every card, plus a **Needs attention** filter so the whole backlog
of "not actually postable" work is one click away.

The commercial argument, for the SaaS framing: a content tool that stores posts
is a folder. A content tool that *knows the standard and tells you where you
miss it* is a system, and the readiness rule set is where a customer's own
publishing standard gets encoded. It is also the honest place to hang a future
approval gate — you cannot ask for sign-off on a carousel that cannot pass its
own checks.

Readiness is **advisory, never blocking**. Nothing here disables a save, a
status change or a post date; a carousel with three blockers can still be
marked `posted` if the agent knows better than the rule. The feature reports.

## UI Changes

**`/content-studio/[carouselId]`** — a new **Readiness** card renders directly
under the header row, above the Schedule / Post links row, so the verdict is
the first thing on the record. Header: a score chip (`0–100`), the verdict
badge, and a one-line summary (`2 blockers · 3 warnings`). Body: the check list,
blockers first, then warnings, then passes collapsed behind a "Show N passing
checks" toggle so a clean carousel renders as three lines, not twenty.

Each row is an icon + label + detail sentence. Icons: lucide `ShieldCheck`
(card), `CircleAlert` (blocker), `TriangleAlert` (warning), `CircleCheck`
(pass). No new colour values — blockers use `text-error`, warnings
`text-warning`, passes `text-success`, all existing DaisyUI semantic tokens.

**`/content-studio`** — every library card gets a small readiness dot in the
top-left corner of the meta strip, with the verdict as its `title`. The filter
bar gains a **Needs attention** toggle button that keeps only carousels whose
verdict is `blocked` or `needs_work`. Because readiness is derived client-side
from the rows already fetched, the filter is applied after the query, not
through `ContentCarouselFilters` — no new service filter, no extra request.

DaisyUI components used: `badge`, `badge-error` / `badge-warning` /
`badge-success`, `btn btn-xs`. The score renders as plain text, not a
`radial-progress` ring — see the As-built note.

```
┌─ Readiness ───────────────────────────────────── 62 · NEEDS WORK ─┐
│ ●  Caption is empty                                                │
│    A carousel at "scheduled" ships with its caption. Write it in   │
│    the Caption card below.                                         │
│ ▲  Post date has passed                                            │
│    2026-08-11 is in the past and the status is still scheduled.    │
│ ▲  No source on a stat slide                                       │
│    Slide 4 shows a number with no source line.                     │
│ › Show 8 passing checks                                            │
└────────────────────────────────────────────────────────────────────┘
```

## Mock Data Schema

**None.** Every check reads fields that already exist on `ContentCarousel`
(`slides`, `status`, `platform`, `postDate`, `caption`, `hashtags`, `postUrlIg`,
`postUrlLi`, `segment`, `theme`, `layout`) plus the content-identity
`vocabulary` element that `CaptionEditor` already reads through
`useContentIdentityElement`. Readiness is **derived, never stored** — there is
no `readinessScore` column and there should not be one, because a stored score
goes stale the moment any field it summarises changes.

Consistency rules the fixtures must keep for the feature to read true:

- The fixture rows must span the verdict range. As shipped (measured, not
  assumed — see the As-built section for the exact table): carousel 1 reads
  `ready`, carousel 4 reads `needs work`, and carousels 2, 3 and 5 read
  `blocked`. If a fixture is edited so every row passes, the feature demos as a
  row of green dots and proves nothing — so the harness asserts both that at
  least one row reads `ready` and that more than one verdict is present.
- No fixture may be given a hashtag that appears in the vocabulary's
  `bannedTerms`; the banned-hashtag check is meant to fire on agent input, not
  on seed data.

## Feasibility

| What the feature needs | Exists today as | Or: REQUIRES BACKEND |
|---|---|---|
| The carousel's fields to check | `useContentCarousel()` / `useContentCarousels()` — already fetched | — |
| Banned-term list | content-identity `vocabulary` element via `useContentIdentityElement()` — the same read `CaptionEditor` already does | — |
| Caption / hashtag limits | `captionLimitsFor()` in `src/lib/content-studio/caption.ts` | — |
| Permalink presence per targeted platform | `postUrlFor()` / `isTargeted()` in `src/lib/content-studio/social.ts` | — |
| Rule evaluation | `src/lib/content-studio/readiness.ts`, pure functions, no network | — |
| Filtering the library by verdict | client-side over the fetched page | — (a server-side `readiness` filter would need the rules to run in the backend; see open question 2) |
| **Customer-editable rule set** | — | REQUIRES BACKEND: a per-org readiness policy (which rules are on, blocker vs warning, thresholds) stored as a content-identity element. Shipped here as a module-level constant so the rules are reviewable before they become configurable. |
| **Readiness across the whole library, not just the fetched page** | — | REQUIRES BACKEND: aggregate counts per verdict on the list endpoint, so the "Needs attention" count is true beyond `perPage`. Today the filter is honest about operating on what was fetched (`limit: 100` on the library query covers the fixture set). |

**Open questions for triage:**

1. **Is "post date has passed while still `scheduled`" a blocker or a
   warning?** Shipped as a **blocker**, because it is the one check that means
   the workflow itself has failed rather than the content being thin. It is
   also the check most likely to annoy: an agent who deliberately leaves last
   month's post at `scheduled` sees a red carousel forever. Easy to demote.
2. **Should readiness ever be computed server-side?** Client-side is right
   while the rules are cheap and the page size is small. The moment a customer
   wants "show me every blocked carousel across 400 records", the rules have to
   move to the backend and this module becomes the shared spec for them.
3. **Should `ready` status require a `ready` verdict?** The tempting rule is to
   refuse the `ready` / `scheduled` status change while blockers stand. Not
   built — advisory only — but it is the obvious next lever and the reason the
   verdict is exposed as a stable enum rather than just a colour.
4. **Headline overflow thresholds.** `HEADLINE_MAX` is a per-slide-type budget
   read off the template font sizes, not computed from a text measurement. It
   is per TYPE but not yet per LAYOUT: `minimal` runs the cover at 44px rather
   than 39px, so a headline that fits `standard` can overflow `minimal`. If the
   layout set grows this becomes a type-by-layout table.

## Files Touched

| File | Change |
|---|---|
| `src/lib/content-studio/readiness.ts` | **New** — rule set, `evaluateReadiness()`, verdict/score types |
| `src/components/crm/content-studio/ReadinessPanel.tsx` | **New** — the Readiness card |
| `src/components/crm/content-studio/ReadinessDot.tsx` | **New** — the library-card verdict dot |
| `src/app/content-studio/[carouselId]/page.tsx` | Renders `ReadinessPanel` under the header |
| `src/app/content-studio/page.tsx` | Readiness dot on each card; "Needs attention" filter toggle |

## As built — deltas from the plan above

- **The headline budget is per slide type, not one number.** The plan carried a
  flat `HEADLINE_MAX = 62`. That is wrong against the template: the cover runs
  at 39–44px (`.display`), a point at 26–29px, a reflect at 27–30px, a cta at
  29px, so the same character count overflows a cover long before it troubles a
  reflect. Shipped as `HEADLINE_MAX = { cover: 58, point: 72, reflect: 100,
  cta: 66 }` with a default of 72 for the slots that carry a label rather than
  a headline. The flat number falsely flagged three authored fixtures — every
  one of them a `reflect` slide carrying a deliberately long question — which
  is what surfaced the mistake. The warning now names the slide, its type and
  the budget it broke.
- **The overdue rule compares calendar days, not instants.** The first cut
  measured `startOfToday - postDate`, so a carousel dated yesterday evening
  reported "0 days ago". It now floors both sides to their calendar day.
- **No `radial-progress` score ring.** The plan named it; DaisyUI's ring needs
  `--value`, `--size` and `--thickness` as inline CSS variables, and while
  `--value` is a legitimately runtime-computed value under Design Surface Law,
  the size and thickness are not. The score renders as plain text next to the
  verdict badge instead. No hex, no px, no inline style anywhere in the feature.
- **`ReadinessDot` takes the report, not the carousel.** The library grid grades
  each row once into a `GradedCarousel` and reuses that one evaluation for the
  dot, the "Needs attention" filter and its count — rather than evaluating three
  times per card.
- **The library query now asks for `limit: 100`.** The readiness filter and
  "select all shown" both operate on what was fetched, so the page has to hold
  the whole fixture library for either to be honest. At real volume this becomes
  the `REQUIRES BACKEND` row above.
- **Fixture verdicts as shipped** (checked in the harness, so a fixture edit
  that flattens the spread fails a test): carousel 1 `ready (100)`; carousel 4
  `needs work (88)` — no caption, no hashtags, no platform, no date, no segment;
  carousels 2 and 5 `blocked (93)` on the overdue rule; carousel 3 `blocked
  (90)` — status `ready` with no platform chosen. All three verdicts are
  represented, which is the point of the spread.
- Verified: **108 logic assertions plus 36 interactive browser assertions across
  both features of this branch, all passing.** This feature's share covers every
  rule at its boundary (72 vs 73 characters per slot, 2,200 vs 2,201 caption
  characters, 30 vs 31 hashtags, 2 vs 3 slides), the blocker/warning split that
  depends on status, the committed-status escalation, the weighted score
  (one warning = 98, one blocker = 93, blockers outrank warnings in the
  verdict), the stable 14-check list, the banned-term read from the vocabulary
  element including the null-vocabulary case, and five fixture-consistency
  rules. The browser pass drives the panel and the filter for real: the
  "Needs attention" toggle narrows 5 rows to 4 and reports itself pressed, the
  passing-check toggle expands and flips its label, and a freshly duplicated
  carousel re-evaluates to its own verdict rather than inheriting the original's.
- Console verified clean on `/content-studio`, `/content-studio/[id]`,
  `/content-studio/schedule` and `/content-studio/bin`.

**Merge note:** no class name, method signature, hook name or `queryKey`
changes, and no schema additions at all — the feature is pure derivation over
columns that already exist. `readiness.ts` is the shared spec if the rules ever
move server-side.
