# Content Studio

A social-content production tool for a B2B marketing team, built as a self-contained
Next.js app. Plan a carousel, write and lint the caption against a brand voice
spec, pick a theme, export the slides as PNG or PDF, schedule the post, then track
the newsletter campaign that goes out beside it.

No backend, no database, no auth — every screen runs off JSON fixtures behind a
mock API layer, so the whole thing boots with `npm install && npm run dev`.

`Next.js 16` · `React 19` · `TypeScript (strict)` · `Tailwind v4` · `TanStack Query` · `DaisyUI`

> **Demo data.** "Northwind" and every company, contact and metric in the fixtures
> are invented for this demo. No real customer data appears anywhere in this repo.

---

## What it does

| Feature | Detail |
|---|---|
| **Carousel library** | Filter bar, cover thumbnails, CSV import, multi-select bulk actions, archive/restore bin |
| **Slide viewer** | Keyboard-navigable deck with six themes across two independent axes — palette and layout |
| **PNG / PDF export** | Client-side render of each slide via `modern-screenshot`, zipped with `jszip` or laid into a PDF with `jspdf`; all dynamically imported so they stay out of the initial bundle |
| **Caption editor** | Hashtag normalisation, character budget, and a live readiness check |
| **Readiness panel** | Scores a carousel against a brand-voice spec — forbidden words, length norms, register rules — before it can ship |
| **Scheduling** | Month calendar by post date, with per-carousel schedule controls |
| **Newsletter campaigns** | Audience filters over CRM lifecycle stages, email preview, send, and a post-send engagement/click breakdown |

## Run it

Requires Node.js 20+ and npm 10+.

```bash
npm install
npm run dev
```

Open **http://localhost:3401** — it redirects to `/content-studio`.

| Script | What it does |
|---|---|
| `npm run dev` | Dev server on port 3401 |
| `npm run build` | Production build |
| `npm run check` | TypeScript check (`tsc --noEmit`) |

## Routes

| Route | What it is |
|---|---|
| `/content-studio` | Carousel library: filter bar, cover thumbnails, CSV import |
| `/content-studio/[carouselId]` | Detail: slide viewer, theme picker, PNG/PDF export, schedule controls, archive |
| `/content-studio/bin` | Archived carousels, restore or delete |
| `/content-studio/schedule` | Month calendar of carousels by post date |
| `/campaigns` | Newsletter campaigns: list, create form with audience filters, send |
| `/campaigns/[campaignId]` | Email preview tab + analytics tab |

## How it is put together

The interesting constraint: this was written so the UI layer could later be
dropped onto a real REST backend without touching a single component. That shapes
the whole structure.

Data flows one way, and only one way:

```
page  →  hook  →  service  →  JSON fixture
```

- **Services** (`src/lib/services/crm/`) hold method signatures that mirror the
  intended REST endpoints. Swapping the fixture body for a `fetch` is the only
  change a real backend would need.
- **Hooks** (`src/lib/hooks/`) wrap TanStack Query behind a small
  `useApi` / `useApiMutation` pair, so query keys and cache invalidation are
  declared in one place rather than scattered through components.
- **Pages never import a service.** They only ever call a hook. That rule is what
  keeps the swap cheap.
- **`src/lib/api/client.ts`** is a mock transport with an artificial delay and a
  discriminated `ApiResult` union, so loading and error states are real code paths
  during development rather than an afterthought.

Mutations update in-memory state and reset on refresh. That is deliberate — the
fixtures stay the single source of truth.

```
src/
├── app/                            # App Router pages, all client components
│   ├── content-studio/             #   list, [carouselId], bin, schedule
│   └── campaigns/                  #   list, [campaignId]
├── components/crm/content-studio/  # CarouselSlide, CarouselViewer, CaptionEditor,
│                                   # ReadinessPanel, ScheduleControls, BulkActionBar
├── data/                           # JSON fixtures — schemas in docs/MOCK-DATA-GUIDE.md
├── lib/
│   ├── api/client.ts               # mock transport: ApiResult / isError / delay
│   ├── hooks/                      # useApi wrapper + per-module hooks
│   ├── services/crm/               # service layer (fixture-backed)
│   └── content-studio/             # CSV parser, caption rules, themes, readiness scoring
├── styles/                         # Tailwind v4 layers + DaisyUI theme
└── types/                          # pagination / query-result types
```

## Design notes

The [`docs/`](docs/) folder holds the written specs for each feature — the
trade-offs considered, the rejected alternatives, and what a real backend would
have to provide. [`docs/feature-carousel-themes.md`](docs/feature-carousel-themes.md)
and [`docs/feature-carousel-readiness.md`](docs/feature-carousel-readiness.md)
are the most representative.

## Licence

MIT — see [LICENSE](LICENSE).
