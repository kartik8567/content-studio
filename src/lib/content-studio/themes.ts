// Content Studio carousel palettes — tokens + labels ONLY. The actual colors live in
// CarouselSlide.module.css (Design Surface Law: TypeScript never holds visual values).
// Keep this token list in sync with:
//   - backend validation CAROUSEL_THEMES (the backend carousel validator)
//   - the [data-palette="…"] override blocks in CarouselSlide.module.css
// `blue` is the default; a null/absent theme renders as blue via the CSS base values.

// `group` splits the picker: "brand" palettes recolour the accent only,
// "aesthetic" palettes repaint the paper surface as well.
export const CAROUSEL_THEMES = [
  { key: "blue", label: "Blue", group: "brand" },
  { key: "emerald", label: "Emerald", group: "brand" },
  { key: "violet", label: "Violet", group: "brand" },
  { key: "amber", label: "Amber", group: "brand" },
  { key: "rose", label: "Rose", group: "brand" },
  { key: "slate", label: "Slate", group: "brand" },
  { key: "dark_academia", label: "Dark Academia", group: "aesthetic" },
  { key: "japandi", label: "Japandi", group: "aesthetic" },
  { key: "astro_attic", label: "Astro Attic", group: "aesthetic" },
  { key: "chinoiserie", label: "Chinoiserie", group: "aesthetic" },
  { key: "neo_brutalism", label: "Neo-Brutalism", group: "aesthetic" },
  { key: "y2k_retro", label: "Y2K Retro", group: "aesthetic" },
  { key: "rocket_punk", label: "Rocket Punk", group: "aesthetic" },
  { key: "cottagecore", label: "Cottagecore", group: "aesthetic" },
  { key: "wabi_sabi", label: "Wabi-Sabi", group: "aesthetic" },
  { key: "noir", label: "Noir", group: "aesthetic" },
  { key: "bauhaus", label: "Bauhaus", group: "aesthetic" },
  { key: "solarpunk", label: "Solarpunk", group: "aesthetic" },
] as const;

export const CAROUSEL_THEME_GROUPS = [
  { key: "brand", label: "Brand" },
  { key: "aesthetic", label: "Aesthetic" },
] as const;

export type CarouselTheme = (typeof CAROUSEL_THEMES)[number]["key"];

export const DEFAULT_CAROUSEL_THEME: CarouselTheme = "blue";

// Layout is the second visual axis, independent of palette: palette sets the
// colours, layout sets the decoration and type scale. Same contract as the
// theme tokens — the concrete values live in CarouselSlide.module.css under
// [data-layout="…"], never here. `standard` is the default; a null/absent
// layout renders standard via the CSS base values.
export const CAROUSEL_LAYOUTS = [
  { key: "standard", label: "Standard" },
  { key: "watermark", label: "Watermark" },
  { key: "minimal", label: "Minimal" },
] as const;

export type CarouselLayout = (typeof CAROUSEL_LAYOUTS)[number]["key"];

export const DEFAULT_CAROUSEL_LAYOUT: CarouselLayout = "standard";
