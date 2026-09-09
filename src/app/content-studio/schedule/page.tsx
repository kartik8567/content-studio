"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import { useContentCarousels } from "@/lib/hooks/crm/use-content-carousel";
import type { ContentCarousel } from "@/lib/services/crm/content-carousel.service";

const STATUS_BADGE: Record<string, string> = {
  draft: "badge-ghost",
  ready: "badge-info",
  scheduled: "badge-primary",
  posted: "badge-success",
  archived: "badge-neutral",
};
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function ymd(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function SchedulePage() {
  const today = new Date();
  const [cursor, setCursor] = useState({ y: today.getFullYear(), m: today.getMonth() });

  const { data } = useContentCarousels({ limit: 100 });

  const byDate = useMemo(() => {
    const list = (data as ContentCarousel[] | undefined) ?? [];
    const map: Record<string, ContentCarousel[]> = {};
    for (const c of list) {
      if (c.postDate) {
        const k = c.postDate.slice(0, 10);
        (map[k] ||= []).push(c);
      }
    }
    return map;
  }, [data]);

  const cells = useMemo(() => {
    const first = new Date(cursor.y, cursor.m, 1);
    const startOffset = (first.getDay() + 6) % 7; // Monday-first
    const start = new Date(cursor.y, cursor.m, 1 - startOffset);
    return Array.from({ length: 42 }, (_, i) =>
      new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)
    );
  }, [cursor]);

  const monthLabel = new Date(cursor.y, cursor.m, 1).toLocaleString("default", {
    month: "long",
    year: "numeric",
  });
  const prev = () => setCursor((c) => (c.m === 0 ? { y: c.y - 1, m: 11 } : { y: c.y, m: c.m - 1 }));
  const next = () => setCursor((c) => (c.m === 11 ? { y: c.y + 1, m: 0 } : { y: c.y, m: c.m + 1 }));
  const todayKey = ymd(today);
  const scheduledCount = ((data as ContentCarousel[] | undefined) ?? []).filter(
    (c) => c.postDate
  ).length;

  return (
    <div className="mx-auto max-w-6xl p-6 space-y-4">
      <Link
        href="/content-studio"
        className="inline-flex items-center gap-1.5 text-sm text-neutral hover:text-base-content"
      >
        <ArrowLeft size={15} /> Content Studio
      </Link>

      <div className="flex items-center gap-3 flex-wrap">
        <h1 className="text-xl font-bold">Schedule</h1>
        <span className="text-xs text-neutral">{scheduledCount} with a post date</span>
        <div className="ml-auto flex items-center gap-2">
          <button type="button" className="btn btn-ghost btn-sm btn-square" onClick={prev}>
            <ChevronLeft size={16} />
          </button>
          <span className="text-sm font-medium w-40 text-center">{monthLabel}</span>
          <button type="button" className="btn btn-ghost btn-sm btn-square" onClick={next}>
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-px bg-base-300 border border-base-300 rounded-lg overflow-hidden">
        {WEEKDAYS.map((w) => (
          <div
            key={w}
            className="bg-base-200 text-center text-[11px] uppercase tracking-wide text-neutral py-2"
          >
            {w}
          </div>
        ))}
        {cells.map((d, i) => {
          const key = ymd(d);
          const inMonth = d.getMonth() === cursor.m;
          const items = byDate[key] ?? [];
          return (
            <div key={i} className={`bg-base-100 min-h-24 p-1.5 ${inMonth ? "" : "opacity-40"}`}>
              <div className={`text-xs mb-1 ${key === todayKey ? "font-bold text-primary" : "text-neutral"}`}>
                {d.getDate()}
              </div>
              <div className="space-y-1">
                {items.map((c) => (
                  <Link
                    key={c.id}
                    href={`/content-studio/${c.id}`}
                    title={`${c.title} · ${c.status}`}
                    className={`badge ${STATUS_BADGE[c.status] || "badge-ghost"} badge-sm w-full justify-start truncate text-[10px]`}
                  >
                    {c.day} · {c.archetype}
                  </Link>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <p className="text-xs text-neutral">
        Carousels appear on their post date. Colour = status (scheduled = blue, posted = green). Click to open.
      </p>
    </div>
  );
}
