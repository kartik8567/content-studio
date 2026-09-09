import React, { forwardRef } from "react";
import type { ContentSlide } from "@/lib/services/crm/content-carousel.service";
import type { CarouselLayout, CarouselTheme } from "@/lib/content-studio/themes";
import styles from "./CarouselSlide.module.css";

// Highlight the `accent` substring of `text` in brand blue (the one blue phrase per headline).
function withAccent(text: string | null, accent: string | null): React.ReactNode {
  if (!text) return null;
  if (!accent) return text;
  const idx = text.indexOf(accent);
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <span className={styles.b}>{accent}</span>
      {text.slice(idx + accent.length)}
    </>
  );
}

function ProgressDots({ index, total }: { index: number; total: number }) {
  return (
    <span className={styles.dots}>
      {Array.from({ length: total }).map((_, i) => (
        <i key={i} className={`${styles.dot} ${i === index ? styles.dotOn : ""}`} />
      ))}
    </span>
  );
}

interface CarouselSlideProps {
  slide: ContentSlide;
  index: number;
  total: number;
  format: "ig" | "li";
  /** Carousel palette token; null/undefined renders the default (blue). */
  theme?: CarouselTheme | null;
  /** Carousel layout token; null/undefined renders the default (standard). */
  layout?: CarouselLayout | null;
}

export const CarouselSlide = forwardRef<HTMLDivElement, CarouselSlideProps>(
  function CarouselSlide({ slide, index, total, format, theme, layout }, ref) {
    const navy = slide.surface === "navy";
    const rootClass = `${styles.slide} ${navy ? styles.navy : styles.paper} ${format === "li" ? styles.li : ""}`;
    const num = `${String(slide.no).padStart(2, "0")} / ${String(total).padStart(2, "0")}`;

    const body = () => {
      switch (slide.type) {
        case "cover":
          return (
            <>
              <h3 className={styles.display}>{withAccent(slide.headline, slide.accent)}</h3>
              {slide.body && <p className={styles.sub}>{slide.body}</p>}
            </>
          );
        case "point":
          return (
            <>
              {slide.headline && <p className={styles.point}>{withAccent(slide.headline, slide.accent)}</p>}
              {slide.body && <p className={styles.say}>{slide.body}</p>}
              {slide.source && <p className={styles.src}>{slide.source}</p>}
            </>
          );
        case "stat":
          return (
            <>
              <p className={styles.stat}>
                {slide.headline}
                {slide.accent && <span className={styles.statUnit}>{slide.accent}</span>}
              </p>
              {slide.body && <p className={styles.statcap}>{slide.body}</p>}
              {slide.source && <p className={styles.src}>{slide.source}</p>}
            </>
          );
        case "figs":
          return (
            <>
              <div className={styles.figs}>
                {(slide.figs ?? []).map((f, i, arr) => (
                  <React.Fragment key={i}>
                    <div className={i === arr.length - 1 ? styles.figLast : undefined}>
                      <div className={styles.figN}>{f.n}</div>
                      <div className={styles.figL}>{f.l}</div>
                    </div>
                    {i < arr.length - 1 && <div className={styles.arrow}>→</div>}
                  </React.Fragment>
                ))}
              </div>
              {slide.body && <p className={styles.say} style={{ marginTop: 26 }}>{slide.body}</p>}
              {slide.source && <p className={styles.src}>{slide.source}</p>}
            </>
          );
        case "reflect":
          return (
            <>
              <p className={styles.reflect}>{withAccent(slide.headline, slide.accent)}</p>
              {slide.body && <p className={styles.sub}>{slide.body}</p>}
            </>
          );
        case "steps":
          return (
            <ul className={styles.steps}>
              {(slide.steps ?? []).map((s, i) => (
                <li key={i} className={styles.stepItem}>
                  <span className={`${styles.stepI} ${s.mark ? styles.stepMark : ""}`}>{s.i}</span>
                  <span className={styles.stepT}>{s.t}</span>
                </li>
              ))}
            </ul>
          );
        case "cta":
          return (
            <>
              {slide.headline && <p className={styles.ctaH}>{slide.headline}</p>}
              {slide.body && <p className={styles.sub}>{slide.body}</p>}
              {slide.cta?.label && <span className={styles.ctaLink}>{slide.cta.label} →</span>}
            </>
          );
        case "end":
          return (
            <div className={styles.endmark}>
              <div className={styles.logo}>
                {slide.headline?.includes("Thought") ? (
                  <>
                    Deep<span className={styles.logoB}>Thought</span>
                  </>
                ) : (
                  slide.headline
                )}
              </div>
              {slide.body && <p className={styles.tl}>{slide.body}</p>}
            </div>
          );
        default:
          return slide.headline ? <p className={styles.point}>{slide.headline}</p> : null;
      }
    };

    return (
      <div
        className={rootClass}
        ref={ref}
        data-palette={theme ?? undefined}
        data-layout={layout ?? undefined}
      >
        {/* Ghosted wordmark for the `watermark` layout. Always in the tree;
            CSS decides whether it shows, so no visual logic lives here. */}
        <span className={styles.watermark} aria-hidden="true">
          Northwind
        </span>
        <div className={styles.rail}>
          <span className={styles.eyebrow}>{slide.kicker}</span>
          <span className={styles.num}>{num}</span>
        </div>
        <div className={styles.main}>{body()}</div>
        <div className={styles.foot}>
          <span className={styles.wordmark}>Northwind</span>
          <ProgressDots index={index} total={total} />
        </div>
      </div>
    );
  }
);
