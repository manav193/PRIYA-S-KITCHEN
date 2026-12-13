"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Expand, X } from "lucide-react";
import type { GalleryCategory, GalleryImage } from "@/types/database";
import { readDemoStore, subscribeDemoStore } from "@/lib/demoStore";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { cn } from "@/lib/format";

type FilterKey = "all" | GalleryCategory;

const FILTERS: Array<{ key: FilterKey; label: string }> = [
  { key: "all", label: "All" },
  { key: "ambiance", label: "Ambiance" },
  { key: "food", label: "Culinary" },
  { key: "events", label: "Celebrations" },
];

const CATEGORY_LABEL: Record<GalleryCategory, string> = {
  ambiance: "Ambiance",
  food: "Culinary",
  events: "Celebrations",
};

/**
 * Editorial 12-column asymmetric rhythm repeating every 7 frames:
 * Row 1: 7 + 5
 * Row 2: 4 + 4 + 4
 * Row 3: 5 + 7
 */
function gridSpanClass(index: number): string {
  const mod = index % 7;
  if (mod === 0) return "md:col-span-7 aspect-[16/11]";
  if (mod === 1) return "md:col-span-5 aspect-[4/3] md:aspect-auto md:h-full";
  if (mod === 2 || mod === 3 || mod === 4) return "md:col-span-4 aspect-[4/3]";
  if (mod === 5) return "md:col-span-5 aspect-[4/3] md:aspect-auto md:h-full";
  return "md:col-span-7 aspect-[16/11]";
}

export default function GalleryShowcase({ images: serverImages }: { images: GalleryImage[] }) {
  const [demoImages, setDemoImages] = useState<GalleryImage[] | null>(null);
  const [activeFilter, setActiveFilter] = useState<FilterKey>("all");
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const lastTriggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (isSupabaseConfigured) return;
    const sync = () => setDemoImages(readDemoStore().gallery ?? null);
    sync();
    return subscribeDemoStore(sync);
  }, []);

  const images = demoImages ?? serverImages;

  const filtered = useMemo(
    () => (activeFilter === "all" ? images : images.filter((img) => img.category === activeFilter)),
    [images, activeFilter],
  );

  const counts = useMemo(() => {
    const base: Record<FilterKey, number> = {
      all: images.length,
      ambiance: 0,
      food: 0,
      events: 0,
    };
    for (const img of images) base[img.category] += 1;
    return base;
  }, [images]);

  const closeLightbox = useCallback(() => {
    setActiveIndex(null);
    // Restore focus to the photo button that opened the modal
    window.requestAnimationFrame(() => {
      lastTriggerRef.current?.focus();
    });
  }, []);

  const showPrev = useCallback(() => {
    setActiveIndex((idx) => (idx === null ? null : (idx - 1 + filtered.length) % filtered.length));
  }, [filtered.length]);

  const showNext = useCallback(() => {
    setActiveIndex((idx) => (idx === null ? null : (idx + 1) % filtered.length));
  }, [filtered.length]);

  // Keyboard navigation + body scroll lock when Lightbox is open
  useEffect(() => {
    if (activeIndex === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeBtnRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeLightbox();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        showPrev();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        showNext();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [activeIndex, closeLightbox, showPrev, showNext]);

  const activeItem = activeIndex !== null ? filtered[activeIndex] ?? null : null;

  return (
    <div>
      {/* Minimal Category Filter Tabs */}
      <div className="border-b border-line bg-cream">
        <div className="container-page flex items-center justify-between py-4">
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto" role="tablist" aria-label="Gallery categories">
            {FILTERS.map((tab) => {
              const selected = activeFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => {
                    setActiveFilter(tab.key);
                    setActiveIndex(null);
                  }}
                  className={cn(
                    "inline-flex h-10 items-center gap-2 whitespace-nowrap border px-4 text-xs font-semibold uppercase tracking-[0.16em] transition-colors",
                    selected
                      ? "border-ink bg-ink text-cream"
                      : "border-transparent text-muted hover:border-line-strong hover:text-ink",
                  )}
                >
                  <span>{tab.label}</span>
                  <span
                    className={cn(
                      "text-[10px] tabular-nums",
                      selected ? "text-cream/70" : "text-subtle",
                    )}
                  >
                    {counts[tab.key]}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="hidden text-xs text-subtle md:block">
            Select any photograph to inspect full-screen
          </p>
        </div>
      </div>

      {/* Editorial Asymmetric Photo Grid */}
      <div className="container-page py-12 sm:py-16">
        <div className="grid grid-cols-1 gap-5 md:auto-rows-[300px] md:grid-cols-12 lg:auto-rows-[340px]">
          {filtered.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={(e) => {
                lastTriggerRef.current = e.currentTarget;
                setActiveIndex(idx);
              }}
              className={cn(
                "group relative w-full overflow-hidden border border-line bg-sand text-left focus-visible:outline-2 focus-visible:outline-brass",
                gridSpanClass(idx),
              )}
              aria-label={`View full-screen: ${item.caption} (${CATEGORY_LABEL[item.category]})`}
            >
              <Image
                src={item.image_url}
                alt={item.caption}
                fill
                sizes="(max-width: 768px) 100vw, (max-width: 1200px) 58vw, 720px"
                className="object-cover transition-transform duration-700 group-hover:scale-[1.03]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-ink/75 via-ink/10 to-transparent opacity-85 transition-opacity duration-300 group-hover:opacity-95" />

              <span
                className="absolute right-3.5 top-3.5 inline-flex h-8 w-8 items-center justify-center border border-cream/30 bg-ink/50 text-cream opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100"
                aria-hidden="true"
              >
                <Expand className="h-3.5 w-3.5" strokeWidth={1.75} />
              </span>

              <div className="absolute inset-x-0 bottom-0 p-5 text-cream">
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#E3B988]">
                  {CATEGORY_LABEL[item.category]}
                </p>
                <p className="mt-1 font-serif text-xl leading-snug text-cream sm:text-2xl">
                  {item.caption}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Keyboard-Accessible Full-Screen Lightbox Modal */}
      {activeItem && activeIndex !== null && (
        <div
          className="animate-fade-in fixed inset-0 z-50 flex flex-col bg-ink/95 text-cream"
          role="dialog"
          aria-modal="true"
          aria-label={`Image viewer: ${activeItem.caption}`}
        >
          {/* Top bar */}
          <div className="flex items-center justify-between border-b border-cream/15 px-5 py-4 sm:px-8">
            <div className="flex items-center gap-3 text-xs">
              <span className="font-mono text-[#E3B988]">
                {String(activeIndex + 1).padStart(2, "0")} /{" "}
                {String(filtered.length).padStart(2, "0")}
              </span>
              <span className="text-cream/30">&middot;</span>
              <span className="uppercase tracking-[0.2em] text-cream/80">
                {CATEGORY_LABEL[activeItem.category]}
              </span>
            </div>

            <button
              ref={closeBtnRef}
              type="button"
              onClick={closeLightbox}
              className="inline-flex h-10 items-center gap-2 border border-cream/25 px-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-cream transition-colors hover:bg-cream hover:text-ink"
              aria-label="Close full-screen viewer (Escape)"
            >
              <span className="hidden sm:inline">Close</span>
              <X className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>

          {/* Stage */}
          <div
            className="relative flex flex-1 items-center justify-center px-4 py-6 sm:px-16"
            onClick={(e) => {
              if (e.target === e.currentTarget) closeLightbox();
            }}
          >
            {filtered.length > 1 && (
              <button
                type="button"
                onClick={showPrev}
                className="absolute left-3 z-10 inline-flex h-11 w-11 items-center justify-center border border-cream/25 bg-ink/70 text-cream transition-colors hover:bg-cream hover:text-ink sm:left-6"
                aria-label="Previous photograph (Left arrow)"
              >
                <ChevronLeft className="h-5 w-5" strokeWidth={1.75} />
              </button>
            )}

            <div className="relative h-full max-h-[72vh] w-full max-w-5xl">
              <Image
                src={activeItem.image_url}
                alt={activeItem.caption}
                fill
                priority
                sizes="95vw"
                className="object-contain"
              />
            </div>

            {filtered.length > 1 && (
              <button
                type="button"
                onClick={showNext}
                className="absolute right-3 z-10 inline-flex h-11 w-11 items-center justify-center border border-cream/25 bg-ink/70 text-cream transition-colors hover:bg-cream hover:text-ink sm:right-6"
                aria-label="Next photograph (Right arrow)"
              >
                <ChevronRight className="h-5 w-5" strokeWidth={1.75} />
              </button>
            )}
          </div>

          {/* Caption bar */}
          <div className="border-t border-cream/15 px-5 py-4 text-center sm:px-8">
            <p className="font-serif text-xl text-cream sm:text-2xl">{activeItem.caption}</p>
            <p className="mt-1 text-[11px] text-cream/50">
              Use Left / Right arrow keys to browse &middot; Escape to close
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
