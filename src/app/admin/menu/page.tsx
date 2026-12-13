"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { Pencil, Plus, Search, Star, Trash2, X } from "lucide-react";
import { useAdmin } from "@/context/AdminContext";
import {
  MENU_CATEGORIES,
  type MenuCategory,
  type MenuItem,
  type MenuVariant,
  type SpiceLevel,
} from "@/types/database";
import { PHOTO } from "@/lib/mockData";
import { cn, formatINR } from "@/lib/format";
import VegMark from "@/components/ui/VegMark";

interface DishDraft {
  id?: string;
  created_at?: string;
  name: string;
  description: string;
  category: MenuCategory;
  is_veg: boolean;
  is_bestseller: boolean;
  spice_level: SpiceLevel;
  image_url: string;
  is_available: boolean;
  variants: MenuVariant[];
}

function emptyDishDraft(): DishDraft {
  return {
    name: "",
    description: "",
    category: "Biryanis",
    is_veg: false,
    is_bestseller: false,
    spice_level: "spicy",
    image_url: PHOTO.dumBiryaniBrass,
    is_available: true,
    variants: [
      { label: "Single", price: 180 },
      { label: "Full", price: 340 },
      { label: "Family", price: 680 },
    ],
  };
}

function dishToDraft(item: MenuItem): DishDraft {
  return {
    id: item.id,
    created_at: item.created_at,
    name: item.name,
    description: item.description,
    category: item.category,
    is_veg: item.is_veg,
    is_bestseller: item.is_bestseller,
    spice_level: item.spice_level,
    image_url: item.image_url,
    is_available: item.is_available,
    variants:
      item.variants && item.variants.length > 0
        ? item.variants.map((v) => ({ ...v }))
        : [{ label: "Standard", price: item.price }],
  };
}

export default function AdminMenuPage() {
  const {
    menuItems,
    upsertMenuItem,
    toggleDishAvailability,
    toggleDishBestseller,
    removeMenuItem,
    isBusy,
  } = useAdmin();

  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"All" | MenuCategory>("All");
  const [stockFilter, setStockFilter] = useState<"all" | "in_stock" | "sold_out">("all");
  const [dietFilter, setDietFilter] = useState<"all" | "veg" | "nonveg">("all");
  const [modalDraft, setModalDraft] = useState<DishDraft | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return menuItems.filter((item) => {
      if (categoryFilter !== "All" && item.category !== categoryFilter) return false;
      if (stockFilter === "in_stock" && !item.is_available) return false;
      if (stockFilter === "sold_out" && item.is_available) return false;
      if (dietFilter === "veg" && !item.is_veg) return false;
      if (dietFilter === "nonveg" && item.is_veg) return false;
      if (q) {
        const hay = `${item.name} ${item.category} ${item.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [menuItems, query, categoryFilter, stockFilter, dietFilter]);

  const applyPortionPreset = (preset: "sff" | "sf" | "single" | "standard") => {
    if (!modalDraft) return;
    const base = modalDraft.variants[0]?.price ?? 180;
    if (preset === "sff") {
      setModalDraft({
        ...modalDraft,
        variants: [
          { label: "Single", price: base },
          { label: "Full", price: Math.round(base * 1.9) },
          { label: "Family", price: Math.round(base * 3.75) },
        ],
      });
    } else if (preset === "sf") {
      setModalDraft({
        ...modalDraft,
        variants: [
          { label: "Single", price: base },
          { label: "Full", price: Math.round(base * 1.85) },
        ],
      });
    } else if (preset === "single") {
      setModalDraft({
        ...modalDraft,
        variants: [{ label: "Single", price: base }],
      });
    } else {
      setModalDraft({
        ...modalDraft,
        variants: [{ label: "Standard", price: base }],
      });
    }
  };

  const handleSaveDish = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!modalDraft) return;
    const validVariants = modalDraft.variants
      .map((v) => ({ label: v.label.trim(), price: Math.max(0, Number(v.price) || 0) }))
      .filter((v) => v.label.length > 0);

    const ok = await upsertMenuItem({
      id: modalDraft.id,
      created_at: modalDraft.created_at,
      name: modalDraft.name,
      description: modalDraft.description,
      category: modalDraft.category,
      is_veg: modalDraft.is_veg,
      is_bestseller: modalDraft.is_bestseller,
      spice_level: modalDraft.spice_level,
      image_url: modalDraft.image_url || PHOTO.dumBiryaniBrass,
      is_available: modalDraft.is_available,
      variants: validVariants,
      price: validVariants[0]?.price ?? 0,
    });
    if (ok) setModalDraft(null);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow eyebrow-rule">Catalog &amp; Portion Pricing</p>
          <h1 className="display mt-3 text-4xl text-ink sm:text-5xl">
            Menu &amp; <span className="italic font-normal">Portion</span> Manager
          </h1>
          <p className="mt-2 text-sm text-muted">
            {menuItems.length} dishes across {MENU_CATEGORIES.length} official sections. Toggle
            Out-of-Stock in one click or configure Single / Full / Family pricing.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModalDraft(emptyDishDraft())}
          className="btn btn-primary"
        >
          <Plus className="h-4 w-4" />
          Add Dish
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className="border border-line bg-card p-4">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle"
              strokeWidth={1.75}
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search 90 dishes..."
              className="field h-10 pl-9 text-sm"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as "All" | MenuCategory)}
              className="field h-10 text-sm"
              aria-label="Filter by category"
            >
              <option value="All">All Categories ({menuItems.length})</option>
              {MENU_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={dietFilter}
              onChange={(e) => setDietFilter(e.target.value as "all" | "veg" | "nonveg")}
              className="field h-10 text-sm"
              aria-label="Filter by diet"
            >
              <option value="all">Veg &amp; Non-Veg</option>
              <option value="veg">Pure Veg Only</option>
              <option value="nonveg">Non-Veg Only</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={stockFilter}
              onChange={(e) =>
                setStockFilter(e.target.value as "all" | "in_stock" | "sold_out")
              }
              className="field h-10 text-sm"
              aria-label="Filter by stock"
            >
              <option value="all">All Stock</option>
              <option value="in_stock">In Stock</option>
              <option value="sold_out">Out of Stock</option>
            </select>
          </div>
        </div>
      </div>

      {/* Dishes List */}
      <div className="border border-line bg-card">
        <div className="border-b border-line px-5 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-subtle">
          Showing {filtered.length} of {menuItems.length} dishes
        </div>

        {filtered.length === 0 ? (
          <p className="p-10 text-center text-sm text-muted">
            No dishes match the active filters.
          </p>
        ) : (
          <ul className="divide-y divide-line">
            {filtered.map((item) => (
              <li
                key={item.id}
                className={cn(
                  "flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center sm:px-5",
                  !item.is_available && "bg-cream/60",
                )}
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <div className="relative h-14 w-14 shrink-0 overflow-hidden border border-line bg-sand">
                    <Image
                      src={item.image_url}
                      alt={item.name}
                      fill
                      sizes="56px"
                      className="object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <VegMark isVeg={item.is_veg} size={13} />
                      <h3 className="truncate font-serif text-xl font-medium text-ink">
                        {item.name}
                      </h3>
                      <span className="border border-line bg-cream px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                        {item.category}
                      </span>
                    </div>

                    {/* Variant Portion Pills */}
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {(item.variants?.length
                        ? item.variants
                        : [{ label: "Standard", price: item.price }]
                      ).map((v) => (
                        <span
                          key={v.label}
                          className="border border-brass/25 bg-brass-tint px-2 py-0.5 text-[11px] font-medium tabular-nums text-ink"
                        >
                          {v.label !== "Standard" ? `${v.label}: ` : ""}
                          <strong>{formatINR(v.price)}</strong>
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Right Controls: Bestseller, 1-click Stock Switch, Edit, Delete */}
                <div className="flex flex-wrap items-center gap-3 sm:shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleDishBestseller(item.id, !item.is_bestseller)}
                    title="Toggle Chef's Signature badge"
                    className={cn(
                      "inline-flex h-8 items-center gap-1 border px-2.5 text-[10px] font-semibold uppercase tracking-[0.12em]",
                      item.is_bestseller
                        ? "border-brass bg-brass-tint text-brass"
                        : "border-line text-subtle hover:border-ink hover:text-ink",
                    )}
                  >
                    <Star
                      className="h-3 w-3"
                      fill={item.is_bestseller ? "currentColor" : "none"}
                    />
                    Signature
                  </button>

                  {/* 1-Click Out-of-Stock Toggle */}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={item.is_available}
                    onClick={() => toggleDishAvailability(item.id, !item.is_available)}
                    className={cn(
                      "inline-flex h-8 items-center gap-2 border px-3 text-[11px] font-semibold uppercase tracking-[0.12em] transition-colors",
                      item.is_available
                        ? "border-emerald-700/35 bg-emerald-950/[0.05] text-emerald-900"
                        : "border-red-900/35 bg-red-950/[0.06] text-red-900",
                    )}
                  >
                    <span
                      className={cn(
                        "h-2 w-2 rounded-full",
                        item.is_available ? "bg-emerald-600" : "bg-red-700",
                      )}
                    />
                    {item.is_available ? "In Stock" : "Out of Stock"}
                  </button>

                  <button
                    type="button"
                    onClick={() => setModalDraft(dishToDraft(item))}
                    className="inline-flex h-8 w-8 items-center justify-center border border-line text-muted hover:border-ink hover:text-ink"
                    aria-label={`Edit ${item.name}`}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeMenuItem(item.id)}
                    className="inline-flex h-8 w-8 items-center justify-center border border-line text-muted hover:border-red-800 hover:text-red-800"
                    aria-label={`Delete ${item.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Add / Edit Dish & Portion Pricing Modal */}
      {modalDraft && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/55 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dish-modal-title"
        >
          <form
            onSubmit={handleSaveDish}
            className="max-h-[92vh] w-full max-w-2xl overflow-y-auto border border-line bg-card p-6 sm:p-8"
          >
            <div className="flex items-center justify-between border-b border-line pb-4">
              <h2 id="dish-modal-title" className="font-serif text-2xl font-medium text-ink">
                {modalDraft.id ? `Edit "${modalDraft.name}"` : "Add New Menu Dish"}
              </h2>
              <button
                type="button"
                onClick={() => setModalDraft(null)}
                className="inline-flex h-8 w-8 items-center justify-center border border-line text-ink"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="d-name" className="label">
                    Dish Name *
                  </label>
                  <input
                    id="d-name"
                    type="text"
                    required
                    value={modalDraft.name}
                    onChange={(e) => setModalDraft({ ...modalDraft, name: e.target.value })}
                    placeholder="Chicken Fry Piece Biryani"
                    className="field"
                  />
                </div>
                <div>
                  <label htmlFor="d-cat" className="label">
                    Menu Category *
                  </label>
                  <select
                    id="d-cat"
                    value={modalDraft.category}
                    onChange={(e) =>
                      setModalDraft({
                        ...modalDraft,
                        category: e.target.value as MenuCategory,
                      })
                    }
                    className="field"
                  >
                    {MENU_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="d-desc" className="label">
                  Description
                </label>
                <textarea
                  id="d-desc"
                  rows={2}
                  value={modalDraft.description}
                  onChange={(e) => setModalDraft({ ...modalDraft, description: e.target.value })}
                  placeholder="Describe preparation, spices and accompaniments..."
                  className="field"
                />
              </div>

              {/* Multi-Portion Variant Editor (Single / Full / Family) */}
              <div className="border border-line bg-cream/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="label mb-0">Portion Variants &amp; Pricing (₹) *</p>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => applyPortionPreset("sff")}
                      className="border border-line-strong bg-card px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink hover:border-brass"
                    >
                      Single / Full / Family
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPortionPreset("sf")}
                      className="border border-line-strong bg-card px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink hover:border-brass"
                    >
                      Single / Full
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPortionPreset("single")}
                      className="border border-line-strong bg-card px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink hover:border-brass"
                    >
                      Single Only
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPortionPreset("standard")}
                      className="border border-line-strong bg-card px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink hover:border-brass"
                    >
                      Standard Price
                    </button>
                  </div>
                </div>

                <div className="mt-3 space-y-2">
                  {modalDraft.variants.map((v, idx) => (
                    <div key={idx} className="flex items-center gap-2.5">
                      <input
                        type="text"
                        required
                        value={v.label}
                        onChange={(e) => {
                          const next = modalDraft.variants.map((row, i) =>
                            i === idx ? { ...row, label: e.target.value } : row,
                          );
                          setModalDraft({ ...modalDraft, variants: next });
                        }}
                        placeholder="Single / Full / Family"
                        className="field h-9 flex-1 text-sm"
                      />
                      <input
                        type="number"
                        required
                        min={0}
                        value={v.price}
                        onChange={(e) => {
                          const next = modalDraft.variants.map((row, i) =>
                            i === idx ? { ...row, price: Number(e.target.value) } : row,
                          );
                          setModalDraft({ ...modalDraft, variants: next });
                        }}
                        placeholder="Price ₹"
                        className="field h-9 w-32 text-sm"
                      />
                      <button
                        type="button"
                        disabled={modalDraft.variants.length <= 1}
                        onClick={() =>
                          setModalDraft({
                            ...modalDraft,
                            variants: modalDraft.variants.filter((_, i) => i !== idx),
                          })
                        }
                        className="inline-flex h-9 w-9 items-center justify-center border border-line bg-card text-muted hover:text-red-800 disabled:opacity-40"
                        aria-label="Remove portion row"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setModalDraft({
                      ...modalDraft,
                      variants: [...modalDraft.variants, { label: "Family", price: 600 }],
                    })
                  }
                  className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-brass underline"
                >
                  <Plus className="h-3 w-3" />
                  Add another portion tier
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="d-diet" className="label">
                    Dietary Type
                  </label>
                  <select
                    id="d-diet"
                    value={modalDraft.is_veg ? "veg" : "nonveg"}
                    onChange={(e) =>
                      setModalDraft({ ...modalDraft, is_veg: e.target.value === "veg" })
                    }
                    className="field"
                  >
                    <option value="veg">Pure Vegetarian</option>
                    <option value="nonveg">Non-Vegetarian</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="d-spice" className="label">
                    Spice Level
                  </label>
                  <select
                    id="d-spice"
                    value={modalDraft.spice_level}
                    onChange={(e) =>
                      setModalDraft({
                        ...modalDraft,
                        spice_level: e.target.value as SpiceLevel,
                      })
                    }
                    className="field"
                  >
                    <option value="mild">Mild</option>
                    <option value="medium">Medium</option>
                    <option value="spicy">Spicy</option>
                  </select>
                </div>

                <div className="flex flex-col justify-end gap-2 pb-1 text-xs font-medium">
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={modalDraft.is_available}
                      onChange={(e) =>
                        setModalDraft({ ...modalDraft, is_available: e.target.checked })
                      }
                      className="h-4 w-4 accent-brass"
                    />
                    In Stock
                  </label>
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={modalDraft.is_bestseller}
                      onChange={(e) =>
                        setModalDraft({ ...modalDraft, is_bestseller: e.target.checked })
                      }
                      className="h-4 w-4 accent-brass"
                    />
                    Chef&rsquo;s Signature
                  </label>
                </div>
              </div>

              <div>
                <label htmlFor="d-img" className="label">
                  Image URL (Unsplash or Supabase Storage)
                </label>
                <input
                  id="d-img"
                  type="url"
                  required
                  value={modalDraft.image_url}
                  onChange={(e) => setModalDraft({ ...modalDraft, image_url: e.target.value })}
                  className="field"
                />
              </div>
            </div>

            <div className="mt-7 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setModalDraft(null)}
                className="btn btn-outline"
              >
                Cancel
              </button>
              <button type="submit" disabled={isBusy} className="btn btn-primary">
                {isBusy ? "Saving..." : "Save Dish"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
