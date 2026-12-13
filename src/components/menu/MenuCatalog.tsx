"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { Search, ShoppingBag, X } from "lucide-react";
import { MENU_CATEGORIES, type MenuCategory, type MenuItem, type SpiceLevel } from "@/types/database";
import { CATEGORY_NOTES } from "@/lib/constants";
import { useCart } from "@/context/CartContext";
import { readDemoStore, subscribeDemoStore } from "@/lib/demoStore";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { cn, formatINR } from "@/lib/format";
import VegMark from "@/components/ui/VegMark";
import SpiceTag from "@/components/ui/SpiceTag";
import AddToCart from "@/components/ui/AddToCart";

const SPICE_FILTERS: Array<{ value: "all" | SpiceLevel; label: string }> = [
  { value: "all", label: "Any Spice" },
  { value: "mild", label: "Mild" },
  { value: "medium", label: "Medium" },
  { value: "spicy", label: "Spicy" },
];

function MenuCard({ item }: { item: MenuItem }) {
  const variants =
    item.variants && item.variants.length > 0
      ? item.variants
      : [{ label: "Standard", price: item.price }];
  const [selectedIdx, setSelectedIdx] = useState(0);
  const { getVariantQuantity, isHydrated } = useCart();

  const safeIdx = selectedIdx < variants.length ? selectedIdx : 0;
  const activeVariant = variants[safeIdx];
  const hasMultiplePortions = variants.length > 1;

  return (
    <article
      className={cn(
        "group flex gap-4 border border-line bg-card p-4 transition-colors duration-200 hover:border-line-strong sm:gap-5 sm:p-5",
        !item.is_available && "opacity-65",
      )}
    >
      {/* Left: Editorial dish copy + portion selector */}
      <div className="flex min-w-0 flex-1 flex-col justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <VegMark isVeg={item.is_veg} size={15} />
            {item.is_bestseller && (
              <span className="border border-brass/30 bg-brass-tint px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-brass">
                Signature
              </span>
            )}
            <SpiceTag level={item.spice_level} />
          </div>

          <h3 className="mt-2 font-serif text-[21px] font-medium leading-snug text-ink sm:text-2xl">
            {item.name}
          </h3>

          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="font-serif text-lg font-semibold tabular-nums text-ink">
              {formatINR(activeVariant.price)}
            </span>
            {activeVariant.label !== "Standard" && (
              <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-subtle">
                &middot; {activeVariant.label}
              </span>
            )}
          </div>

          <p className="mt-2 line-clamp-2 text-[13.5px] leading-relaxed text-muted sm:text-sm">
            {item.description}
          </p>
        </div>

        {/* Multi-portion pills: Single / Full / Family */}
        {hasMultiplePortions && (
          <div
            className="mt-3.5 flex flex-wrap gap-1.5"
            role="radiogroup"
            aria-label={`Choose portion for ${item.name}`}
          >
            {variants.map((v, idx) => {
              const active = idx === safeIdx;
              const qtyInBag = isHydrated ? getVariantQuantity(item.id, v.label) : 0;
              return (
                <button
                  key={v.label}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setSelectedIdx(idx)}
                  className={cn(
                    "inline-flex items-center gap-1.5 border px-2.5 py-1 text-[11px] transition-colors",
                    active
                      ? "border-brass bg-brass-tint font-semibold text-ink"
                      : "border-line-strong bg-cream/60 font-medium text-muted hover:border-ink hover:text-ink",
                  )}
                >
                  <span>{v.label}</span>
                  <span className={cn("tabular-nums", active ? "text-brass" : "text-subtle")}>
                    {formatINR(v.price)}
                  </span>
                  {qtyInBag > 0 && (
                    <span className="ml-0.5 bg-brass px-1 text-[9px] font-bold tabular-nums text-white">
                      {qtyInBag}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Right: Dish photograph + Add / [- 1 +] stepper */}
      <div className="flex w-28 shrink-0 flex-col items-center justify-between sm:w-36">
        <div className="relative aspect-square w-full overflow-hidden border border-line bg-sand">
          <Image
            src={item.image_url}
            alt={item.name}
            fill
            sizes="(max-width: 640px) 112px, 144px"
            className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
          />
        </div>
        <div className="mt-2.5 w-full">
          <AddToCart
            item={item}
            selectedVariant={activeVariant}
            size="sm"
            className="w-full"
          />
        </div>
      </div>
    </article>
  );
}

export default function MenuCatalog({ items: serverItems }: { items: MenuItem[] }) {
  const [demoItems, setDemoItems] = useState<MenuItem[] | null>(null);
  const [activeCategory, setActiveCategory] = useState<"All" | MenuCategory>("All");
  const [pureVegOnly, setPureVegOnly] = useState(false);
  const [spiceFilter, setSpiceFilter] = useState<"all" | SpiceLevel>("all");
  const [query, setQuery] = useState("");

  const { itemCount, subtotal, openCart, isHydrated } = useCart();

  useEffect(() => {
    if (isSupabaseConfigured) return;
    const sync = () => setDemoItems(readDemoStore().menuItems ?? null);
    sync();
    return subscribeDemoStore(sync);
  }, []);

  const items = demoItems ?? serverItems;

  const dietaryFiltered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (pureVegOnly && !item.is_veg) return false;
      if (spiceFilter !== "all" && item.spice_level !== spiceFilter) return false;
      if (q) {
        const hay = `${item.name} ${item.description} ${item.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, pureVegOnly, spiceFilter, query]);

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of MENU_CATEGORIES) map.set(c, 0);
    for (const item of dietaryFiltered) {
      map.set(item.category, (map.get(item.category) ?? 0) + 1);
    }
    return map;
  }, [dietaryFiltered]);

  const visibleSections = useMemo(() => {
    const categoriesToShow =
      activeCategory === "All" ? MENU_CATEGORIES : ([activeCategory] as const);
    return categoriesToShow
      .map((category) => ({
        category,
        dishes: dietaryFiltered.filter((i) => i.category === category),
      }))
      .filter((section) => section.dishes.length > 0);
  }, [activeCategory, dietaryFiltered]);

  const hasActiveFilters =
    pureVegOnly || spiceFilter !== "all" || query.trim().length > 0 || activeCategory !== "All";

  const resetFilters = () => {
    setActiveCategory("All");
    setPureVegOnly(false);
    setSpiceFilter("all");
    setQuery("");
  };

  const count = isHydrated ? itemCount : 0;

  return (
    <div>
      {/* ================================================================ */}
      {/* Sticky Category & Dietary Control Bar                            */}
      {/* ================================================================ */}
      <div
        className="sticky z-30 border-b border-line bg-cream/95 backdrop-blur-md"
        style={{ top: "var(--nav-h)" }}
      >
        <div className="container-page py-3.5">
          {/* Row 1: Search + Pure Veg FSSAI Toggle + Spice Level Tags */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative flex-1 lg:max-w-sm">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <label htmlFor="menu-search" className="sr-only">
                Search dishes
              </label>
              <input
                id="menu-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search dum biryani, gongura, pulao, 65, noodles..."
                className="h-10 w-full border border-line-strong bg-card pl-10 pr-9 text-sm text-ink placeholder:text-subtle focus:border-ink focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-subtle hover:text-ink"
                  aria-label="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Pure Veg Toggle Switch */}
              <button
                type="button"
                role="switch"
                aria-checked={pureVegOnly}
                onClick={() => setPureVegOnly((v) => !v)}
                className={cn(
                  "inline-flex h-10 items-center gap-2.5 border px-3.5 text-xs font-semibold uppercase tracking-[0.14em] transition-colors",
                  pureVegOnly
                    ? "border-veg bg-veg/[0.08] text-ink"
                    : "border-line-strong bg-card text-ink hover:border-ink",
                )}
              >
                <VegMark isVeg size={14} />
                <span>Pure Veg</span>
                <span
                  className={cn(
                    "relative inline-flex h-4 w-7 items-center rounded-full transition-colors",
                    pureVegOnly ? "bg-veg" : "bg-line-strong",
                  )}
                  aria-hidden="true"
                >
                  <span
                    className={cn(
                      "inline-block h-3 w-3 rounded-full bg-white transition-transform",
                      pureVegOnly ? "translate-x-3.5" : "translate-x-0.5",
                    )}
                  />
                </span>
              </button>

              <span className="hidden items-center gap-1.5 border border-line bg-card/70 px-2.5 py-2 text-[11px] text-muted sm:inline-flex">
                <VegMark isVeg={false} size={13} />
                <span>Non-Veg</span>
              </span>

              <div
                className="inline-flex h-10 items-center border border-line-strong bg-card p-0.5"
                role="group"
                aria-label="Filter by spice level"
              >
                {SPICE_FILTERS.map((sp) => {
                  const active = spiceFilter === sp.value;
                  return (
                    <button
                      key={sp.value}
                      type="button"
                      onClick={() => setSpiceFilter(sp.value)}
                      className={cn(
                        "h-full px-2.5 text-[11px] font-semibold uppercase tracking-[0.13em] transition-colors sm:px-3",
                        active ? "bg-ink text-cream" : "text-muted hover:text-ink",
                      )}
                    >
                      {sp.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Row 2: Horizontal Category Tabs */}
          <nav aria-label="Menu categories" className="mt-3 border-t border-line pt-2.5">
            <ul className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
              <li>
                <button
                  type="button"
                  onClick={() => setActiveCategory("All")}
                  className={cn(
                    "inline-flex h-9 items-center gap-2 whitespace-nowrap px-3.5 text-xs font-semibold uppercase tracking-[0.15em] transition-colors",
                    activeCategory === "All"
                      ? "bg-ink text-cream"
                      : "text-muted hover:bg-sand hover:text-ink",
                  )}
                >
                  <span>All Menu</span>
                  <span
                    className={cn(
                      "text-[10px] tabular-nums",
                      activeCategory === "All" ? "text-cream/75" : "text-subtle",
                    )}
                  >
                    ({dietaryFiltered.length})
                  </span>
                </button>
              </li>
              {MENU_CATEGORIES.map((category) => {
                const isSelected = activeCategory === category;
                const catCount = categoryCounts.get(category) ?? 0;
                return (
                  <li key={category}>
                    <button
                      type="button"
                      onClick={() => setActiveCategory(category)}
                      className={cn(
                        "inline-flex h-9 items-center gap-2 whitespace-nowrap px-3.5 text-xs font-semibold uppercase tracking-[0.15em] transition-colors",
                        isSelected
                          ? "bg-ink text-cream"
                          : "text-muted hover:bg-sand hover:text-ink",
                      )}
                    >
                      <span>{category}</span>
                      <span
                        className={cn(
                          "text-[10px] tabular-nums",
                          isSelected ? "text-cream/75" : "text-subtle",
                        )}
                      >
                        ({catCount})
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>
      </div>

      {/* ================================================================ */}
      {/* Menu Sections                                                    */}
      {/* ================================================================ */}
      <div className="container-page py-12 sm:py-16">
        {visibleSections.length === 0 ? (
          <div className="border border-line bg-card px-6 py-16 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-brass">
              No Matching Dishes
            </p>
            <p className="mt-3 font-serif text-3xl text-ink">
              Nothing in our kitchen matches those filters.
            </p>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted">
              Try clearing the search query or relaxing the Pure Veg and spice level filters to view
              all dishes.
            </p>
            {hasActiveFilters && (
              <button type="button" onClick={resetFilters} className="btn btn-outline mt-6">
                Reset All Filters
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-16">
            {visibleSections.map(({ category, dishes }) => (
              <section key={category} aria-labelledby={`cat-${category}`}>
                <div className="flex flex-col justify-between gap-2 border-b border-line pb-5 sm:flex-row sm:items-end">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-brass">
                      {dishes.length} {dishes.length === 1 ? "Dish" : "Dishes"}
                    </p>
                    <h2
                      id={`cat-${category}`}
                      className="display mt-1 text-3xl text-ink sm:text-4xl"
                    >
                      {category}
                    </h2>
                  </div>
                  <p className="max-w-md text-xs leading-relaxed text-muted sm:text-right">
                    {CATEGORY_NOTES[category]}
                  </p>
                </div>

                <div className="mt-6 grid gap-5 lg:grid-cols-2">
                  {dishes.map((item) => (
                    <MenuCard key={item.id} item={item} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>

      {/* ================================================================ */}
      {/* Persistent Bottom Bag Bar                                        */}
      {/* ================================================================ */}
      {count > 0 && (
        <div className="sticky bottom-4 z-20 px-4 sm:px-6">
          <div className="mx-auto flex max-w-2xl items-center justify-between gap-4 border border-cream/15 bg-ink px-5 py-3.5 text-cream">
            <div className="flex items-center gap-3">
              <ShoppingBag
                className="h-4 w-4 text-[#E3B988]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <div className="text-xs sm:text-sm">
                <span className="font-semibold tabular-nums">
                  {count} {count === 1 ? "item" : "items"}
                </span>
                <span className="mx-2 text-cream/40">&middot;</span>
                <span className="font-serif text-base font-medium tabular-nums sm:text-lg">
                  {formatINR(subtotal)}
                </span>
                <span className="ml-1.5 hidden text-[11px] text-cream/60 sm:inline">
                  + taxes
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={openCart}
              className="inline-flex h-9 items-center gap-2 bg-brass px-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-white transition-colors hover:bg-brass-deep"
            >
              View Order
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
