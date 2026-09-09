import { Inter } from "next/font/google";

// Self-hosted Inter (the carousel brand font). next/font serves it same-origin, so
// html-to-image can embed its @font-face when exporting — a cross-origin Google Fonts
// <link> cannot be read (cssRules SecurityError) and breaks/hangs the export.
export const carouselFont = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-carousel",
  display: "swap",
});
