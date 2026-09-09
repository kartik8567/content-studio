"use client";

import { useRef, useState } from "react";
import { Download, FileText } from "lucide-react";
import { CarouselSlide } from "./CarouselSlide";
import { carouselFont } from "./font";
import type { ContentCarousel } from "@/lib/services/crm/content-carousel.service";
import {
  CAROUSEL_LAYOUTS,
  CAROUSEL_THEMES,
  CAROUSEL_THEME_GROUPS,
  DEFAULT_CAROUSEL_LAYOUT,
  DEFAULT_CAROUSEL_THEME,
  type CarouselLayout,
  type CarouselTheme,
} from "@/lib/content-studio/themes";
import { notify } from "@/utils/shared/toast.utils";

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function CarouselViewer({
  carousel,
  onThemeChange,
  onLayoutChange,
}: {
  carousel: ContentCarousel;
  /** Persist a new palette; omit to render read-only (no picker shown). */
  onThemeChange?: (theme: CarouselTheme) => void;
  /** Persist a new layout; omit to render read-only (no picker shown). */
  onLayoutChange?: (layout: CarouselLayout) => void;
}) {
  const [format, setFormat] = useState<"ig" | "li">("ig");
  const [theme, setTheme] = useState<CarouselTheme>(carousel.theme ?? DEFAULT_CAROUSEL_THEME);
  const [layout, setLayout] = useState<CarouselLayout>(
    carousel.layout ?? DEFAULT_CAROUSEL_LAYOUT
  );
  const [exporting, setExporting] = useState<"png" | "pdf" | null>(null);
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);
  const slides = carousel.slides?.slides ?? [];

  function pickTheme(next: CarouselTheme) {
    setTheme(next); // optimistic: recolor immediately, persist in the background
    onThemeChange?.(next);
  }

  function pickLayout(next: CarouselLayout) {
    setLayout(next); // optimistic, same contract as the palette picker
    onLayoutChange?.(next);
  }

  // Capture every slide full-bleed at 2.5x (432 -> 1080 wide) as a PNG blob.
  // modern-screenshot (robust drop-in for html-to-image; embeds web fonts without the
  // stylesheet-scan freeze). Per-slide timeout guards against any hang.
  async function captureSlides(): Promise<Blob[]> {
    const { domToBlob } = await import("modern-screenshot");
    const nodes = slideRefs.current.filter(Boolean) as HTMLDivElement[];
    const restore: Array<() => void> = [];
    nodes.forEach((n) => {
      const prev = n.style.borderRadius;
      n.style.borderRadius = "0px";
      restore.push(() => (n.style.borderRadius = prev));
    });
    try {
      const blobs: Blob[] = [];
      for (const node of nodes) {
        const blob = await Promise.race([
          domToBlob(node, { scale: 2.5, type: "image/png" }),
          new Promise<null>((_, rej) => setTimeout(() => rej(new Error("capture timed out")), 20000)),
        ]);
        if (blob) blobs.push(blob);
      }
      return blobs;
    } finally {
      restore.forEach((r) => r());
    }
  }

  function blobToDataUrl(blob: Blob): Promise<string> {
    return new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(r.result as string);
      r.onerror = rej;
      r.readAsDataURL(blob);
    });
  }

  async function exportPng() {
    if (!slides.length) return;
    setExporting("png");
    try {
      const blobs = await captureSlides();
      const JSZip = (await import("jszip")).default;
      const zip = new JSZip();
      blobs.forEach((b, i) => zip.file(`slide-${String(i + 1).padStart(2, "0")}.png`, b));
      const zipBlob = await zip.generateAsync({ type: "blob" });
      downloadBlob(zipBlob, `${carousel.externalId}-${format}.zip`);
      notify.success(`Exported ${blobs.length} images (${format.toUpperCase()})`);
    } catch (e) {
      notify.error("Image export failed");
      console.error("[content-studio] png export", e);
    } finally {
      setExporting(null);
    }
  }

  async function exportPdf() {
    if (!slides.length) return;
    setExporting("pdf");
    try {
      const blobs = await captureSlides();
      const { jsPDF } = await import("jspdf");
      const w = 1080;
      const h = format === "ig" ? 1350 : 1080;
      const doc = new jsPDF({ unit: "px", format: [w, h], orientation: "portrait", hotfixes: ["px_scaling"] });
      for (let i = 0; i < blobs.length; i++) {
        const dataUrl = await blobToDataUrl(blobs[i]);
        if (i > 0) doc.addPage([w, h], "portrait");
        doc.addImage(dataUrl, "PNG", 0, 0, w, h);
      }
      doc.save(`${carousel.externalId}-${format}.pdf`);
      notify.success(`Exported PDF (${format.toUpperCase()})`);
    } catch (e) {
      notify.error("PDF export failed");
      console.error("[content-studio] pdf export", e);
    } finally {
      setExporting(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-xs uppercase tracking-wide text-neutral">Format</span>
        <button
          type="button"
          className={`btn btn-xs ${format === "ig" ? "btn-primary" : "btn-ghost"}`}
          onClick={() => setFormat("ig")}
        >
          Instagram · 4:5
        </button>
        <button
          type="button"
          className={`btn btn-xs ${format === "li" ? "btn-primary" : "btn-ghost"}`}
          onClick={() => setFormat("li")}
        >
          LinkedIn · 1:1
        </button>
        <span className="text-xs text-neutral ml-1">{slides.length} slides</span>

        {onThemeChange && (
          <div className="flex items-center gap-2 ml-3">
            <span className="text-xs uppercase tracking-wide text-neutral">Theme</span>
            <select
              className="select select-xs select-bordered"
              value={theme}
              onChange={(e) => pickTheme(e.target.value as CarouselTheme)}
            >
              {CAROUSEL_THEME_GROUPS.map((g) => (
                <optgroup key={g.key} label={g.label}>
                  {CAROUSEL_THEMES.filter((t) => t.group === g.key).map((t) => (
                    <option key={t.key} value={t.key}>
                      {t.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
        )}

        {onLayoutChange && (
          <div className="flex items-center gap-2 ml-3">
            <span className="text-xs uppercase tracking-wide text-neutral">Layout</span>
            {CAROUSEL_LAYOUTS.map((l) => (
              <button
                key={l.key}
                type="button"
                className={`btn btn-xs ${layout === l.key ? "btn-primary" : "btn-ghost"}`}
                onClick={() => pickLayout(l.key)}
              >
                {l.label}
              </button>
            ))}
          </div>
        )}

        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            className="btn btn-xs btn-outline gap-1.5"
            disabled={!!exporting}
            onClick={exportPng}
          >
            <Download size={13} />
            {exporting === "png" ? "Exporting…" : "PNGs (.zip)"}
          </button>
          <button
            type="button"
            className="btn btn-xs btn-outline gap-1.5"
            disabled={!!exporting}
            onClick={exportPdf}
          >
            <FileText size={13} />
            {exporting === "pdf" ? "Exporting…" : "PDF"}
          </button>
        </div>
      </div>

      <div className={`flex gap-5 overflow-x-auto pb-4 ${carouselFont.variable}`}>
        {slides.map((slide, i) => (
          <div key={slide.no ?? i} className="shrink-0">
            <CarouselSlide
              ref={(el) => {
                slideRefs.current[i] = el;
              }}
              slide={slide}
              index={i}
              total={slides.length}
              format={format}
              theme={theme}
              layout={layout}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
