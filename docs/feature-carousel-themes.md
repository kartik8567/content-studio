# feature-carousel-themes

## Status

| Axis | State |
|---|---|
| **Layout** (`standard` / `watermark` / `minimal`) | **BUILT.** Renders, persists, exports. Needs the `layout` column before it ships. |
| **Palette** (12 new aesthetic tokens) | **BUILT on Kartik's instruction**, with the backend risk understood and accepted — see the warning below. |

> **Read this before merging.** The backend validates `theme` against a fixed
> `CAROUSEL_THEMES` array. All 12 new tokens are rejected with a 400 until that
> array is extended. Everything renders correctly in the sandbox; nothing
> persists in production until the validation list and the `layout` column
> land. This was flagged twice before building and built anyway, deliberately,
> so the look could be reviewed rather than argued about in the abstract.

## Goal & Impact

Carousels currently render in one of six palettes and exactly one visual
treatment. A marketing agent producing five carousels a week has no way to make
a nature-led post read differently from a tech-led one, so the whole library
looks like one deck. This feature widens the visual range along **two
independent axes** — palette and layout — and adds a Northwind watermark
treatment. Thirteen palettes × three layouts gives 39 looks from two small
enums, instead of 39 bespoke themes nobody can maintain.

Both axes stay pure tokens. Every colour, gradient and decoration lives in
`CarouselSlide.module.css`; TypeScript continues to hold no visual values
(Design Surface Law).

## UI Changes

**`CarouselViewer`** — the theme `<select>` becomes a swatch grid: each palette
renders as a small two-tone chip showing its accent and dark surface, so the
agent picks by eye rather than by name. A second row of buttons picks the
layout. Both persist optimistically, exactly as the current theme picker does.

**`CarouselSlide`** — gains `data-layout` on the root alongside the existing
`data-palette`. No structural JSX change beyond that attribute and the
watermark element; the slot model, rail, dots and footer are untouched.

**`/content-studio`** — the cover thumbnail already renders through
`CarouselSlide`, so the library grid picks up both axes for free.

DaisyUI components used: `btn btn-xs`, `tooltip`, existing `select` removed.

```
Format  [ IG 4:5 ] [ LI 1:1 ]      12 slides

Palette ■■ ■■ ■■ ■■ ■■ ■■ ■■ ■■ ■■ ■■ ■■ ■■ ■■
        blue emerald violet amber rose slate forest
        tech deep_sea sunset botanical retro mono

Layout  [ Standard ] [ Watermark ] [ Minimal ]
```

## Mock Data Schema

**Axis 1 — `theme`** (existing field, extended enum), now in two families.
`brand` (the original six) recolours the accent only. `aesthetic` (12 new)
repaints the paper surface as well — background, ink, hairlines and the
muted/faint text ramp — which is what makes them read as distinct looks rather
than recoloured accents.

| Token | Reading |
|---|---|
| `dark_academia` | oxblood and brass on parchment |
| `japandi` | warm oat, charcoal, one clay accent |
| `astro_attic` | vintage space programme: aged chart paper, brass, deep-space navy |
| `chinoiserie` | porcelain blue and gold on ivory |
| `neo_brutalism` | hard black on white, one shout of yellow, square corners |
| `y2k_retro` | chrome-era magenta and cyan over deep purple |
| `rocket_punk` | atomic age: rocket orange against a teal console |
| `cottagecore` | sage, cream, soft green shade |
| `wabi_sabi` | clay, stone and moss — weathered, low contrast |
| `noir` | high-contrast monochrome, single blood-red accent |
| `bauhaus` | primary red and yellow, hard geometry |
| `solarpunk` | leaf and sunlight |

To support this the slide's base block gained paper-surface custom properties
(`--paper-bg`, `--paper-ink`, `--paper-border`, `--muted`, `--faint`, `--rule`,
`--radius`) and 17 previously-hardcoded declarations now read from them.
Defaults are unchanged, so `blue` renders byte-identically to before.

`astro_attic` was interpreted as retro-futurist / vintage-space; confirm if
something else was meant.

**Axis 2 — `layout`** (new field, `string | null`, null renders `standard`):

| Token | What it does |
|---|---|
| `standard` | today's template, unchanged — the default |
| `watermark` | oversized Northwind wordmark ghosted behind the content well |
| `minimal` | rail eyebrow and progress dots suppressed, type scale up, wider margins |

Consistency rules:
- Both are **tokens only**. No hex, gradient or px value enters TypeScript or
  JSX; every value lands in `CarouselSlide.module.css` under
  `[data-palette="…"]` / `[data-layout="…"]`.
- `theme: null` keeps rendering `blue`; `layout: null` renders `standard`.
  Existing fixtures need no migration.
- Token names are snake_case (`deep_sea`, not `deepSea` or `deep-sea`).
- The watermark is **rendered type, not an image asset** — it reuses the
  existing wordmark string. No image files, so no asset pipeline is involved.
- `themes.ts` stays the single token list and must match the backend's
  `CAROUSEL_THEMES` validation array and the CSS override blocks — all three,
  or a carousel silently renders default.

## Feasibility

| What the feature needs | Exists today as | Or: REQUIRES BACKEND |
|---|---|---|
| Palette token per carousel | `theme` field + `update({theme})` + `CAROUSEL_THEMES` in `themes.ts` | — |
| **The 7 new palette tokens to persist** | — | **REQUIRES BACKEND: extend `CAROUSEL_THEMES` in `the backend carousel validator`. Until then the API rejects them and the picker cannot save.** |
| A layout independent of palette | — | REQUIRES BACKEND: nullable `layout` column + serializer + validation enum, and `layout?` on `UpdateContentCarouselPayload` |
| Colours, gradients, watermark, minimal treatment | `CarouselSlide.module.css` — new `[data-palette]` / `[data-layout]` blocks follow the existing structure | — |
| Swatch + layout picker | `CarouselViewer` already owns the picker and the optimistic-save path | — |
| Thumbnails reflecting both axes | `CoverThumb` already renders `CarouselSlide` | — |
| Setting theme/layout at import time | `import()` ignores both today | REQUIRES BACKEND: `theme` / `layout` columns accepted by the import endpoint (optional — can ship as a follow-up) |
| Photographic backgrounds | — | Out of bounds: needs an image asset pipeline (rail 7, no file storage). Everything here is CSS gradients. |

**The blocker, stated plainly:** the backend validates `theme` against a fixed
list. Every new token is rejected with a 400 until that list is extended, so
the picker will work perfectly in the sandbox and fail in production. This is
the row to settle before UI work is worth doing.

**Open questions for triage:**
1. Extend `CAROUSEL_THEMES`, or is six palettes a deliberate brand constraint?
   If it is deliberate, this feature reduces to the `layout` axis alone.
2. "Plain", "minimalist" and "modern" describe the current template rather than
   a new one. Confirm the mapping above (`mono` palette + `minimal` layout) is
   what was meant.
3. Does the brand team need to sign off on the seven palettes before they enter
   the design system? They are brand surfaces, not app chrome.
4. Should the watermark be the wordmark (shipping here) or the actual
   Northwind logo mark? A logo mark is an SVG asset and needs a home.

## Files Touched

| File | Change |
|---|---|
| `src/components/crm/content-studio/CarouselSlide.module.css` | 7 new `[data-palette]` blocks; 3 `[data-layout]` blocks; watermark element styles |
| `src/components/crm/content-studio/CarouselSlide.tsx` | `layout` prop → `data-layout` attribute; watermark element |
| `src/components/crm/content-studio/CarouselViewer.tsx` | Swatch grid + layout row replacing the `<select>`; layout persisted via `onLayoutChange` |
| `src/lib/content-studio/themes.ts` | 7 tokens appended to `CAROUSEL_THEMES`; new `CAROUSEL_LAYOUTS` + `DEFAULT_CAROUSEL_LAYOUT` |
| `src/lib/services/crm/content-carousel.service.ts` | `layout` on `ContentCarousel` and `UpdateContentCarouselPayload`; added to the `update()` whitelist |
| `src/app/content-studio/[carouselId]/page.tsx` | Pass `onLayoutChange` through to the viewer |
| `src/data/carousels.json` | `layout` on all rows; carousels 2 and 3 set to `watermark` / `minimal` so the library demonstrates the range |

## As built — deltas from the plan above

- The palette set is **12 named aesthetics**, not the 7 generic tokens first
  proposed — those were superseded. Enum is now 18 tokens in 2 groups.
- The swatch grid was **not** built. The `<select>` gained `<optgroup>`s
  instead (Brand / Aesthetic), which keeps 18 options navigable without a new
  CSS file — the project rules forbid adding one, and a swatch would need palette
  variables outside `.slide`, restructuring a block the integration contract freezes.
  A swatch picker is a clean follow-up once the enum question is settled.
- The watermark is always present in the DOM and shown by CSS
  (`[data-layout="watermark"] .watermark`), keeping visual logic out of the
  component per Design Surface Law.
- `minimal` suppresses the rail eyebrow and progress dots, right-aligns the
  slide number, widens padding and raises the display/point/reflect type
  scale, with separate LI overrides so the 1:1 format stays balanced.
- Verified: **51 assertions across three harnesses, all passing** — 14 theme
  (token/CSS/fixture three-way sync, snake_case, no orphan blocks, every
  aesthetic repaints the paper), 15 layout (axes independent, round-trip
  through `list()`, imports default to null), 22 bin re-run with no
  regression. All 17 palette blocks and both layout blocks confirmed present
  in the production CSS bundle.
- **Browser pass complete.** Verified by Kartik on localhost 2026-08-16 across
  both features: themes and layouts render, the bin round trip works, console
  clean. Definition of Done items 2–4 met.
- Contrast measured against the shipped blue-on-white baseline rather than an
  absolute target, since the approved design's own small-label ratio is 2.63:1.
  No palette regresses body copy — floor is `astro_attic` at 5.32:1 against a
  6.92:1 baseline. `solarpunk` and `noir` were darkened so no aesthetic sits
  below the existing label baseline.

**Merge note:** no class name, method signature, hook name or `queryKey`
changes. The two schema additions (`theme` enum values, `layout` field) are
proposals per the project rules and are listed above, not assumed.
