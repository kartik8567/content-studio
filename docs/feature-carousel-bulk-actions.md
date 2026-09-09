# feature-carousel-bulk-actions

## Goal & Impact

Content Studio is one-record-at-a-time. Every status change, every platform
choice, every post date and every delete costs a click into the detail page and
a click back. A month's plan is twenty carousels, so the routine Monday job —
"move this week's five to `ready`, put them on Instagram, date them across the
week" — is roughly forty navigations. That is the single biggest reason the
library gets left stale: the cost of tidying it exceeds the value.

This feature adds **multi-select to the library and a bulk action bar**: select
any set of cards, then set status, set platform, set a post date, duplicate, or
move to the bin — once, for all of them. And it adds **Duplicate**, which is
the other half of the same throughput problem: a carousel that performed is
worth re-cutting for the other platform or the next quarter, and today the only
way to get a second copy is to re-import the CSV.

For the SaaS framing this is the seat-value feature. Readiness tells a customer
what is wrong; bulk actions are what makes fixing twenty of them cheap enough
to actually do. Duplicate is what turns a library into an asset — the top
performer becomes the template for the next one instead of a thing you scroll
past.

## UI Changes

**`/content-studio`** — cards become selectable. A checkbox sits in the card's
top-left corner, mirroring the existing delete button's top-right position, and
shows on hover or whenever anything is selected (so the selection never
disappears when the pointer leaves). Clicking the checkbox does not navigate;
it is a sibling of the `<Link>`, not a child, the same containment rule the
delete button already follows.

When at least one card is selected, a **bulk action bar** appears directly
under the filter bar: `N selected`, then `Select all shown` / `Clear`, then the
actions — a status select, a platform select, a date input, a Duplicate button
and a Delete button. The bar is a normal block in the flow, not a floating
overlay, so it never covers a card and needs no z-index or fixed positioning.

Destructive and multiplying actions confirm through the existing
`ConfirmDialog`: bulk delete ("12 carousels move to the bin…") and bulk
duplicate ("12 copies will be created as drafts"). Status / platform / date
apply immediately, with a toast reporting the count.

Selection is cleared whenever the filters change, because a selection that
survives a filter change silently acts on rows the agent can no longer see.

DaisyUI components used: `checkbox checkbox-sm checkbox-primary`, `select
select-xs select-bordered`, `input input-xs input-bordered`, `btn btn-xs`,
`badge`, plus the existing `ConfirmDialog`.

```
┌ Search…  [archetype ▾] [status ▾]  All Mon Tue Wed Thu Fri   8 shown ┐
└──────────────────────────────────────────────────────────────────────┘
┌ 3 selected · Select all shown · Clear ─────────────────────────────── ┐
│  Status [ready ▾]  Platform [both ▾]  Date [2026-09-01]  ⧉ Duplicate  │
│                                                            🗑 Delete   │
└──────────────────────────────────────────────────────────────────────┘
 ┌────────────┐ ┌────────────┐ ┌────────────┐
 │☑        🗑│ │☐        🗑│ │☑        🗑│
 │  cover     │ │  cover     │ │  cover     │
```

**`/content-studio/[carouselId]`** — one addition: a **Duplicate** button in
the header action row, next to Archive and Delete. It creates the copy and
routes to it, so "remix this one" is a single click from the record you are
reading.

## Mock Data Schema

**No new fields.** Both actions are made of writes the schema already supports.

New service methods (new methods are allowed under rail 10; changed signatures
are not, and none change):

| Method | Shape | Notes |
|---|---|---|
| `bulkUpdate(ids, payload)` | `(number[], UpdateContentCarouselPayload) => ApiResult<BulkUpdateResult>` | Same payload type as `update()`. Skips ids that are missing or binned rather than failing the batch; the result carries `updated`, `skipped` and the written rows. |
| `bulkRemove(ids)` | `(number[]) => ApiResult<BulkRemoveResult>` | Soft delete, same as `remove()`. Separate from `bulkUpdate` because `deletedAt` is deliberately not a patchable field — see the As-built note. |
| `duplicate(id)` | `(number) => ApiResult<ContentCarousel>` | Returns the new row. |

Copy rules for `duplicate()` — what carries and what resets:

| Carries | Resets |
|---|---|
| `slides`, `theme`, `layout`, `caption`, `hashtags`, `tags` | `status` → `draft` |
| `day`, `archetype`, `segment`, `companyId`, `sourceRef` | `postDate` → `null`, `scheduledOnPlatform` → `false` |
| `platform`, `formatIg`, `formatLi` (the intent, not the outcome) | `postUrlIg` / `postUrlLi` → `null` |
| | `deletedAt` → `null`, new `id`, new timestamps |

- `title` becomes `"<title> (copy)"`, and `"<title> (copy 2)"`, `(copy 3)`… if
  that name is taken, so a triple-duplicate does not produce three identical
  titles.
- `externalId` must stay unique because `import()` matches on it: the copy gets
  `"<externalId>-copy"`, then `-copy-2`, `-copy-3`. This matters — a copy that
  reused the original's `externalId` would be silently overwritten by the next
  CSV re-import.
- `sortOrder` is `max(sortOrder) + 1`, so copies land at the end of the library
  rather than displacing the original's neighbours.
- `source` is set to `null`: the copy did not come from a CSV, and leaving the
  original's filename there would misreport its provenance.

## Feasibility

| What the feature needs | Exists today as | Or: REQUIRES BACKEND |
|---|---|---|
| Selecting rows in the grid | local component state, no persistence | — |
| Applying one patch to many rows | — | **REQUIRES BACKEND: `PATCH /v3/platform/crm/content-carousels/bulk` taking `{ ids: number[], ...payload }` and returning the updated rows.** Without it the frontend can still loop `update()` per id, at N requests — acceptable for a screenful, wrong as a contract |
| Bulk delete | — | REQUIRES BACKEND: same bulk endpoint accepting a soft-delete, or `DELETE .../bulk`. Falls back to N `remove()` calls |
| Duplicating a carousel | — | **REQUIRES BACKEND: `POST /v3/platform/crm/content-carousels/:id/duplicate`**, server-side so the copy rules (unique `externalId`, reset outcome fields) live next to the uniqueness constraint rather than in the client |
| Unique `externalId` on the copy | mock generates `-copy`, `-copy-2` … | REQUIRES BACKEND: the same suffix walk under the unique index, inside the transaction |
| Routing to the new copy after duplicating | `router.push()` — existing pattern | — |
| Invalidation after a bulk write | `queryClient.invalidateQueries(["crm","content-carousels"])` — existing key | — |
| **Undo for a bulk change** | — | Not built. Bulk delete is already recoverable through the bin; a bulk status change is not. A real undo needs a change-set the backend can reverse — see open question 3 |

**Open questions for triage:**

1. **One bulk endpoint or per-action endpoints?** Spec'd as one `bulk` PATCH
   taking the existing payload type, because every bulk action here is just
   `update()` fanned out and a single endpoint keeps the payload validation in
   one place. A separate bulk-delete verb may still be cleaner server-side.
2. **Partial failure.** The mock skips ids it cannot write and reports
   `updated: n`. The real endpoint has to choose: all-or-nothing in a
   transaction, or best-effort with a per-id result list. The UI is written
   against best-effort (it reports the count actually written), which is the
   more forgiving of the two to tighten later.
3. **Undo.** Worth deciding before this ships to customers: a mis-clicked "set
   all to archived" across 40 rows is currently unrecoverable except by hand.
   The cheap version is a toast-level undo that re-applies the previous values
   from the response — possible only if the bulk response returns the rows as
   they were *before* the write.
4. **Should duplicate copy the caption?** Shipped as yes. The argument for no
   is that a duplicated post going out with identical copy is exactly the
   spammy behaviour both platforms penalise. Carried because the copy starts at
   `draft` and the caption is the thing you edit; flag it if the ruling differs.
5. **Selection across pages.** Selection is per fetched page and is cleared on
   filter change. "Select all 400 matching this filter" is a different feature
   and needs the bulk endpoint to accept a filter rather than an id list.

## Files Touched

| File | Change |
|---|---|
| `src/lib/services/crm/content-carousel.service.ts` | **New methods** `bulkUpdate()` and `duplicate()`; `nextExternalId` / `nextTitle` helpers. No existing signature changed |
| `src/lib/hooks/crm/use-content-carousel.ts` | **New hooks** `useBulkUpdateCarousels()`, `useBulkDeleteCarousels()`, `useDuplicateCarousel()` |
| `src/components/crm/content-studio/BulkActionBar.tsx` | **New** — the selection + actions bar |
| `src/app/content-studio/page.tsx` | Card checkboxes, selection state, bulk bar, confirm dialogs |
| `src/app/content-studio/[carouselId]/page.tsx` | Duplicate button in the header row |

## As built — deltas from the plan above

- **Three service methods, not two.** The plan folded bulk delete into
  `bulkUpdate`. It is its own method — `bulkRemove(ids)` — because binning is a
  soft delete that writes `deletedAt`, and `deletedAt` is deliberately not in
  `UpdateContentCarouselPayload`: letting a general update patch it would turn
  the bin into something any caller could set by accident. Same reason
  `remove()` exists separately from `update()` today.
- **`update()`'s body was refactored, its signature was not.** The column
  whitelist inside `update()` is now the module-level `UPDATABLE_FIELDS`, and
  the write itself is `applyPatch(row, payload)`, shared by `update()` and
  `bulkUpdate()`. One whitelist, two callers — the alternative was duplicating
  eighteen field names and letting them drift. Flagged here because merge rule 2
  calls out service-body changes; this one is behaviour-preserving and is
  covered by an assertion that `update()` still writes after the refactor.
- **`bulkUpdate` reports `skipped` as well as `updated`.** The plan named only
  `updated`. A selection can go stale — a row binned in another tab, an id that
  no longer exists — and the toast says "Updated 9 carousels (1 skipped)" rather
  than silently doing less than it claimed.
- **Bulk duplicate runs sequentially, not in parallel.** `Promise.all` over the
  selection would race the `-copy`, `-copy-2`, `-copy-3` suffix walk and the
  `sortOrder` high-water mark. The loop also means a mid-run failure can report
  how many copies were actually made.
- **The bulk selects are one-shot commands, not bound fields.** Twelve selected
  rows have no single current status to display, so each select snaps back to
  its `set…` placeholder after firing. The date box is the exception — it keeps
  what was applied, because "which date did I just put on these twelve" is worth
  being able to read back. Clearing the platform needs an explicit `__none__`
  sentinel, since the empty value is already the placeholder.
- **`selectedShown`, not `selected`, is what every action writes.** Selection is
  cleared on any filter change, but the bulk handlers additionally intersect the
  selection with what is currently on screen, so a write can never reach a row
  the agent cannot see.
- **The card checkbox sits inside a light plate, not on one.** Putting
  `bg-base-100` on the input itself overrode DaisyUI's checked fill, so a
  selected card read as unselected. The plate is now the wrapping span; the
  checkbox keeps its own checked styling.
- **The duplicate confirmation uses the existing `ConfirmDialog`,** whose
  confirm button is `btn-error`. Duplicating is not destructive, so the red
  button is louder than the action deserves — left as-is rather than widening
  `ConfirmDialog`'s API for one caller, but worth a variant prop if a third
  non-destructive confirmation shows up.
- Verified: **108 logic assertions plus 36 interactive browser assertions across
  both features of this branch, all passing.** This feature's share covers
  `bulkUpdate` across many rows, the empty-selection error, the `postDate` ISO
  normalisation, skipping missing and binned ids, `update()` after the refactor,
  the full duplicate copy/reset table field by field, the deep-copied slides
  (mutating the copy leaves the original untouched), the `-copy` → `-copy-2` →
  `-copy-3` and `(copy)` → `(copy 2)` walks, `sortOrder` landing past every
  existing row, duplicate refusing a missing or binned id, and `bulkRemove`
  moving rows out of the library and into the bin where `restore()` still lifts
  them. The browser pass drives all of it through the UI: select two cards, set
  a status, watch both badges change and the toast report the count; select all
  shown and confirm the control disables; duplicate two and see two `(copy)`
  rows appear; delete two and find exactly three rows in the bin; and duplicate
  from the detail header, which routes to the copy and opens it as a draft.
- Console verified clean on every affected route; no React warnings, no
  hydration mismatches.

**Merge note:** no existing class name, method signature, hook name or
`queryKey` changes. Three new service methods and three new hooks, all following
the existing naming and invalidation conventions. No schema additions — both
features are made of writes the current columns already support. The two bulk
endpoints and the duplicate endpoint are the `REQUIRES BACKEND` rows; until they
exist, production can ship this UI against N sequential calls, which is correct
but chatty.
