# feature-carousel-bin

## Goal & Impact

A marketing agent who imports a CSV cannot currently remove a carousel they are
unhappy with — the library only offers Archive, and only after opening the
carousel. Junk rows from a bad import stay in the library permanently. This
feature adds Delete: the carousel moves to a **Bin**, stays recoverable for 30
days, and is purged after that. It gives the agent a safe way to clear mistakes
without losing anything they did not mean to lose, and keeps the library
showing only carousels that are actually in play.

Archive and Bin stay separate and mean different things: Archive is the
lifecycle side-exit for a carousel you are keeping but not running; Bin is for
content that should not exist. Binning does not change `status` — the two are
orthogonal, so the closed status vocabulary is untouched.

## UI Changes

**`/content-studio` (library list)** — each card gets a Delete action. The card
is currently one `<Link>`; a `<button>` cannot nest inside an anchor, so the
card becomes a `relative` wrapper with the Link inside and the action button as
an absolutely-positioned sibling. Header gets a `Bin` link beside `Schedule`.

**`/content-studio/[carouselId]`** — Delete sits next to the existing Archive
button. On success, `router.push` back to the library, since the record is no
longer readable.

**`/content-studio/bin` (new route)** — table of binned carousels: title, day,
archetype, status it held when binned, and days remaining. Row actions are
`Restore` and `Delete permanently`. Empty state: "The bin is empty."

Both destructive actions go through a shared confirm dialog naming the
carousel. DaisyUI components used: `modal`, `btn`, `badge`, `table table-sm`,
`tabs` (none), `loading loading-spinner`.

```
┌─ Content Studio ───────────── [Bin] [Schedule] [Import CSV] ┐
│ ┌──────────┐ ┌──────────┐                                   │
│ │ cover  ⊗ │ │ cover  ⊗ │   ⊗ = Delete (top-right on hover) │
│ │          │ │          │                                   │
│ └──────────┘ └──────────┘                                   │
└─────────────────────────────────────────────────────────────┘

┌─ Bin ──────────────── 2 carousels · purged after 30 days ───┐
│ Title                    Day  Archetype  Status   Left      │
│ The Rs 2.4 Crore Leak    Mon  engine     draft    28 days   │
│                                    [Restore] [Delete]       │
└─────────────────────────────────────────────────────────────┘
```

## Mock Data Schema

One new field on `ContentCarousel`:

| Field | Type | Meaning |
|---|---|---|
| `deletedAt` | `string \| null` (ISO) | When the carousel was binned. `null` = live. |

Consistency rules it must keep:
- `deletedAt` is orthogonal to `status` — binning never rewrites `status`, and
  restoring returns the carousel to the status it held.
- A carousel with a non-null `deletedAt` never appears in `list()` results,
  the schedule calendar, or any status filter — only in `listBin()`. `get()`
  and `update()` 404 it, so a binned carousel cannot be read or edited.
- Rows whose `deletedAt` is more than 30 days old are treated as purged on
  read (see Feasibility) and are never returned by any method.
- **`externalId` stays unique across library + bin.** Import matches binned
  rows as well as live ones, so re-importing a binned carousel lifts it out of
  the bin and updates its copy rather than creating a second row on the same
  `externalId`. A purged row is skipped, since it is logically gone.
- Fixtures: all 6 existing carousels get `deletedAt: null`; two new rows
  (ids 7, 8) carry a `deletedAt` — 2 days and 22 days old relative to
  2026-08-15 — so the Bin page and the countdown both have data. These are
  wall-clock relative: run the sandbox more than 30 days after those dates and
  both correctly disappear, exactly as production would purge them.

`BIN_RETENTION_DAYS = 30`, hoisted to module level in the service.

## Feasibility

| What the feature needs | Exists today as | Or: REQUIRES BACKEND |
|---|---|---|
| Move a carousel out of the library | `CrmContentCarouselService.remove(id)` + `useDeleteContentCarousel()` (both written, currently unwired) | REQUIRES BACKEND: confirm `DELETE /content-carousels/:id` is a **soft** delete setting `deletedAt`, not a destructive one |
| A `deletedAt` timestamp per carousel | — | REQUIRES BACKEND: nullable `deletedAt` column on the content-carousel table + serializer field |
| List binned carousels | — | REQUIRES BACKEND: `GET /content-carousels?deleted=true` (or equivalent flag on the existing list endpoint) |
| Restore a binned carousel | — | REQUIRES BACKEND: `POST /content-carousels/:id/restore` clearing `deletedAt` |
| Delete permanently, now | — | REQUIRES BACKEND: destructive `DELETE /content-carousels/:id?permanent=true` |
| Purge after 30 days unattended | — | REQUIRES BACKEND: scheduled job deleting rows with `deletedAt < now - 30d`. Cannot be a frontend timer (the project rules). The sandbox simulates it by filtering expired rows on read — correct behaviour, no background execution. |
| Exclude binned carousels from the library and calendar | `list()` already filters; add a `deletedAt` guard in its body | — |
| Days-remaining countdown | derived client-side from `deletedAt` | — |
| Re-import lifts a carousel out of the bin | `import()` upsert, matching binned rows too | REQUIRES BACKEND: the import endpoint's upsert must match soft-deleted rows and clear `deletedAt`, or re-import will collide on the unique `externalId` |

**Open questions for triage (do not build past the sandbox until answered):**
1. Is production's `DELETE` destructive today? If yes, soft-delete is a backend
   change, not just a new column.
2. Should permanent delete be agent-facing at all, or admin-only? There is no
   roles surface in the sandbox; if admin-only, the Bin page ships
   restore-only and the purge is left entirely to the scheduled job.
3. Retention is written as **30 days** throughout. Confirm — the brief said 30
   in one place and 20 in another.
4. Is "Bin" the right label for the CRM's vocabulary, or should it be
   "Recently deleted"? `deleted` is a banned word in the status table, so the
   surface name needs a ruling.

## Files Touched

| File | Change |
|---|---|
| `src/lib/services/crm/content-carousel.service.ts` | Add `deletedAt` to `ContentCarousel`; `BIN_RETENTION_DAYS` + `isExpired()` helpers; `remove()` body becomes soft-delete; new `listBin()`, `restore(id)`, `purge(id)`; `list()` and `get()` skip binned/expired rows |
| `src/lib/hooks/crm/use-content-carousel.ts` | New `useBinnedCarousels()`, `useRestoreCarousel()`, `usePurgeCarousel()`; `useDeleteContentCarousel` gains the missing `["crm","content-carousel", id]` invalidation |
| `src/app/content-studio/page.tsx` | Card restructured for a Delete action; Bin link in the header |
| `src/app/content-studio/[carouselId]/page.tsx` | Delete button; redirect to library on success |
| `src/app/content-studio/bin/page.tsx` | **New** — the Bin view |
| `src/components/crm/content-studio/ConfirmDialog.tsx` | **New** — DaisyUI modal (the codebase must not use `confirm()`) |
| `src/data/carousels.json` | `deletedAt: null` on all rows; two binned fixture rows |

**Merge note:** the three new service methods and three new hooks are additive —
no existing class name, method signature, hook name or `queryKey` changes. The
one edit to an existing hook body (`useDeleteContentCarousel`'s invalidation
set) and the semantic change to `remove()` are flagged here deliberately, per
the integration contract.
