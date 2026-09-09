# feature-carousel-social-links

## Goal & Impact

Once a carousel is published, the CRM loses it. `status` flips to `posted` and
`scheduledOnPlatform` gets ticked, but nothing on the record points at the
actual post, so the only way back to a live carousel is to open Instagram or
LinkedIn and scroll. Agents keep those permalinks in a side spreadsheet, and BD
asks for "the link to the OEE post" a week later and gets nothing.

This feature stores the permalink per platform on the carousel. On the detail
page each platform gets an icon button that opens the live post in a new tab —
tap a carousel in the library, tap the platform icon, land on the post. It is a
small field, but it closes the loop between the CRM's copy of a carousel and
the thing the audience actually saw, and it is the prerequisite for any later
work that wants to read engagement back from a post.

Links are stored per platform and are independent of `platform`, which records
intent, not outcome. A carousel that went to both places carries two links.

## UI Changes

**`/content-studio/[carouselId]`** — a new **Post links** card sits beside the
existing Schedule card. The two are wrapped in a `flex flex-wrap items-start
gap-4` row so they sit side by side on a wide screen and stack on a narrow one;
the card itself reuses ScheduleControls' `max-w-lg` intrinsic form width, so no
new screen-level width wrapper is introduced.

One row per platform: the icon button on the left is the open action, then the
URL field, then a clear button once a link is saved. The icon button is the
affordance the brief asks for — it is an anchor with `target="_blank"` when a
link exists and a disabled button when it does not, so an empty platform reads
as empty rather than broken.

The URL saves on blur or Enter. Validation runs before the mutation and the
error renders under the field, so a LinkedIn URL pasted into the Instagram box
is refused rather than stored.

DaisyUI components used: `btn btn-sm btn-outline`, `btn-square`, `input
input-sm input-bordered`, `input-error`. Icons: lucide `Instagram`, `Linkedin`,
`Link2`, `ExternalLink`, `X`.

```
┌─ Schedule ─────────────┐  ┌─ Post links ──────────────────────────┐
│ Post date   Status     │  │ Paste the post URL once it is live.   │
│ Platform    ☑ Sched…   │  │ ┌──┐                                  │
└────────────────────────┘  │ │IG│ https://instagram.com/p/…   [×]  │
                            │ └──┘                                  │
                            │ ┌──┐                                  │
                            │ │in│ LinkedIn post URL                │
                            │ └──┘ ↑ disabled until a link is saved │
                            └───────────────────────────────────────┘
```

## Mock Data Schema

Two new fields on `ContentCarousel`, following the existing `formatIg` /
`formatLi` naming pair:

| Field | Type | Meaning |
|---|---|---|
| `postUrlIg` | `string \| null` | Instagram permalink. `null` = not posted there. |
| `postUrlLi` | `string \| null` | LinkedIn permalink. `null` = not posted there. |

Consistency rules:

- A link is **evidence of outcome**; `platform` is **intent**. They are stored
  separately and neither derives the other. A link on a platform the carousel
  does not target is allowed but surfaced as a warning in the UI, because it is
  usually a mistake rather than a deliberate cross-post.
- Stored URLs are always `https`, always on that platform's host
  (`instagram.com` / `instagr.am`, `linkedin.com` / `lnkd.in`, plus
  subdomains such as `in.linkedin.com`), and always point at something deeper
  than the host root. `validatePostUrl` enforces all three before the mutation
  fires; a stored value that fails it is a fixture bug.
- Host matching is `host === h || host.endsWith("." + h)` — a suffix test on a
  dot boundary, so `instagram.com.evil.co` is rejected rather than accepted.
- Fixtures: all 8 rows carry both fields. Carousels 1 (`posted`) and 6
  (`archived`, posted in July) carry both links; every other row is `null` on
  both, because nothing else has gone out yet. That keeps the "posted carousels
  have links, unposted ones do not" reading true across the library.
- `import()` defaults both to `null` — a freshly imported carousel has not been
  posted.

**Status side effect.** Saving the first link on a carousel whose status is
`scheduled` advances it to `posted`. This mirrors the existing rule in
`ScheduleControls` where setting a post date on a `draft`/`ready` carousel
advances it to `scheduled`, and it is stated in the card's helper text rather
than happening silently. It fires only from `scheduled`; `draft`, `ready`,
`posted` and `archived` are left alone.

## Feasibility

| What the feature needs | Exists today as | Or: REQUIRES BACKEND |
|---|---|---|
| A permalink per platform on a carousel | — | **REQUIRES BACKEND: two nullable `postUrlIg` / `postUrlLi` columns on the content-carousel table + serializer fields** |
| Saving a link | `CrmContentCarouselService.update()` + `useUpdateContentCarousel()` — both fields added to the payload type and the update whitelist | **REQUIRES BACKEND: `postUrlIg` / `postUrlLi` accepted on `UpdateContentCarouselPayload` and validated server-side (https + host allowlist)** |
| Opening the post | plain `<a target="_blank" rel="noopener noreferrer">` — no service involved | — |
| URL validation | `src/lib/content-studio/social.ts`, client-side, no network | — |
| Advancing `scheduled` → `posted` on the first link | `update({ status })`, already in the payload | — |
| Showing the links in the library grid | — | Not built. The brief is "tap a carousel, then a platform icon", so the icons live on the detail page. A link badge on the library card is a clean follow-up once the columns exist. |
| **Auto-fetching the permalink after posting** | — | Out of bounds here: needs Instagram Graph / LinkedIn UGC API credentials and an OAuth'd server-side integration. Rail 3 (no external calls from the browser) and rail 5 (no auth surface). If it is wanted, it is a backend job that writes the same two columns, and this UI reads it unchanged. |
| Setting links at import time | `import()` sets both to `null` | REQUIRES BACKEND: optional `post_url_ig` / `post_url_li` CSV columns accepted by the import endpoint — only worth it if carousels are ever imported after publishing |

**Open questions for triage:**

1. **Is the `scheduled → posted` advance wanted?** It is the single behavioural
   decision in this feature. The alternative is to store the link and leave
   status alone, making the agent flip it manually. Built as an advance because
   it matches the postDate precedent; easy to remove.
2. **One column pair, or a `postLinks` JSON blob?** Two columns match the
   existing `formatIg`/`formatLi` shape and are cheap to index. A blob would
   absorb a third platform without a migration. Two columns shipped here
   because the platform vocabulary is closed at Instagram and LinkedIn.
3. **Should a saved link lock the carousel's copy?** Once a post is live,
   editing its slides makes the CRM record diverge from what the audience saw.
   Out of scope here, but worth a ruling before re-import can overwrite a
   posted carousel.
4. `lnkd.in` short links are accepted. Confirm that is wanted — they hide the
   destination, so an agent can paste one that points anywhere on LinkedIn.

## Files Touched

| File | Change |
|---|---|
| `src/lib/content-studio/social.ts` | **New** — `SOCIAL_PLATFORMS` tokens, `normalisePostUrl`, `validatePostUrl`, `postUrlFor`, `isTargeted`, `hasAnyPostUrl` |
| `src/components/crm/content-studio/SocialLinks.tsx` | **New** — the Post links card |
| `src/lib/services/crm/content-carousel.service.ts` | `postUrlIg` / `postUrlLi` on `ContentCarousel` and `UpdateContentCarouselPayload`; added to the `update()` whitelist; `import()` defaults them to `null` |
| `src/app/content-studio/[carouselId]/page.tsx` | Schedule + Post links wrapped in a flex row; `SocialLinks` rendered, keyed by carousel id |
| `src/data/carousels.json` | Both fields on all 8 rows; links on carousels 1 and 6 |

## As built — deltas from the plan above

- The open control is an **anchor, not a `<Link>`**. the project rules require
  `<Link>` for internal navigation; these targets are external, so a raw `<a>`
  with `target="_blank" rel="noopener noreferrer"` is the only correct form.
  Flagged here so it does not read as a rule break in review.
- `normalisePostUrl` accepts a bare host (`instagram.com/p/abc`) and upgrades
  `http` to `https`, because agents paste from a share sheet as often as from
  the address bar. Validation then runs on the normalised value.
- Both new components are mounted with `key={carousel.id}` on the detail page.
  Without it, App Router reuses the component instance when you move between
  two carousels and the local draft state carries over to the next record.
- The off-target warning renders only when a link is **saved** for a platform
  the carousel does not target, not while typing — it is a data-consistency
  note, not a validation error, so it does not block the save.
- Verified: **75 assertions across both features of this branch, all passing.**
  This feature's share covers URL normalising, host-suffix matching (including
  the `instagram.com.evil.co` lookalike), cross-platform rejection, http
  rejection, bare-host rejection, `isTargeted` across all four platform
  values, the service round trip through `update()` and `get()`, `import()`
  defaults, and three fixture-consistency rules — every stored link passes its
  own platform validator, sits on a carousel that targets that platform, and
  belongs to a carousel that actually went out.
- **Browser pass complete.** Verified by Kartik on localhost 2026-08-21.
  Definition of Done items 2–4 — every affected route walked, the link
  mutations exercised end to end, console clean — confirmed against the
  running sandbox.

**Merge note:** no class name, method signature, hook name or `queryKey`
changes. The two schema additions are proposals per the project rules and
are listed in the Feasibility table, not assumed.
