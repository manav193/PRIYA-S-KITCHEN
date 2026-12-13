"use client";

import { useEffect, useState } from "react";
import { Loader2, Plus, Save, Trash2 } from "lucide-react";
import { useAdmin } from "@/context/AdminContext";
import type { DeliverySlab, Settings } from "@/types/database";
import { formatMinutes12h, parseTimeToMinutes } from "@/lib/storeStatus";

export default function AdminSettingsPage() {
  const { settings, saveSettings, isBusy } = useAdmin();
  const [draft, setDraft] = useState<Settings>(settings);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const setField = <K extends keyof Settings>(key: K, value: Settings[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const updateSlab = (idx: number, key: keyof DeliverySlab, val: number) => {
    setDraft((prev) => ({
      ...prev,
      delivery_slabs: prev.delivery_slabs.map((slab, i) =>
        i === idx ? { ...slab, [key]: Number.isFinite(val) ? val : 0 } : slab,
      ),
    }));
  };

  const addSlab = () => {
    const lastMax =
      draft.delivery_slabs[draft.delivery_slabs.length - 1]?.max_km ?? 0;
    setDraft((prev) => ({
      ...prev,
      delivery_slabs: [
        ...prev.delivery_slabs,
        { min_km: lastMax, max_km: lastMax + 2, fee: 60, min_order: 299 },
      ],
    }));
  };

  const removeSlab = (idx: number) => {
    if (draft.delivery_slabs.length <= 1) return;
    setDraft((prev) => ({
      ...prev,
      delivery_slabs: prev.delivery_slabs.filter((_, i) => i !== idx),
    }));
  };

  const lunchCutoffPreview = formatMinutes12h(
    Math.max(
      parseTimeToMinutes(draft.lunch_open),
      parseTimeToMinutes(draft.lunch_close) - (draft.order_cutoff_mins || 0),
    ),
  );
  const dinnerCutoffPreview = formatMinutes12h(
    Math.max(
      parseTimeToMinutes(draft.dinner_open),
      parseTimeToMinutes(draft.dinner_close) - (draft.order_cutoff_mins || 0),
    ),
  );

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    await saveSettings(draft);
  };

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-5xl space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow eyebrow-rule">Configuration</p>
          <h1 className="display mt-3 text-4xl text-ink sm:text-5xl">
            Store &amp; <span className="italic font-normal">Delivery</span> Settings
          </h1>
        </div>
        <button type="submit" disabled={isBusy} className="btn btn-primary">
          {isBusy ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Saving...
            </>
          ) : (
            <>
              <Save className="h-4 w-4" />
              Save All Settings
            </>
          )}
        </button>
      </div>

      {/* 1. Split Shift Timings & Auto Cut-Off */}
      <section className="border border-line bg-card p-6 sm:p-8">
        <div className="border-b border-line pb-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-brass">
            IST Kitchen Schedule
          </p>
          <h2 className="mt-1 font-serif text-2xl font-medium text-ink">
            Split-Shift Timings &amp; Online Order Cut-Off
          </h2>
        </div>

        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label htmlFor="lunch-open" className="label">
              Lunch Opens
            </label>
            <input
              id="lunch-open"
              type="time"
              value={draft.lunch_open.slice(0, 5)}
              onChange={(e) => setField("lunch_open", e.target.value)}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="lunch-close" className="label">
              Lunch Closes
            </label>
            <input
              id="lunch-close"
              type="time"
              value={draft.lunch_close.slice(0, 5)}
              onChange={(e) => setField("lunch_close", e.target.value)}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="dinner-open" className="label">
              Dinner Opens
            </label>
            <input
              id="dinner-open"
              type="time"
              value={draft.dinner_open.slice(0, 5)}
              onChange={(e) => setField("dinner_open", e.target.value)}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="dinner-close" className="label">
              Dinner Closes
            </label>
            <input
              id="dinner-close"
              type="time"
              value={draft.dinner_close.slice(0, 5)}
              onChange={(e) => setField("dinner_close", e.target.value)}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="cutoff-mins" className="label">
              Cut-Off Buffer (Mins)
            </label>
            <input
              id="cutoff-mins"
              type="number"
              min={0}
              max={180}
              value={draft.order_cutoff_mins}
              onChange={(e) => setField("order_cutoff_mins", Number(e.target.value))}
              className="field"
            />
          </div>
        </div>

        <div className="mt-5 border border-brass/30 bg-brass-tint px-4 py-3 text-xs text-ink">
          Computed IST online cut-offs: Lunch orders stop at{" "}
          <strong className="font-semibold">{lunchCutoffPreview}</strong> &middot; Dinner orders
          stop at <strong className="font-semibold">{dinnerCutoffPreview}</strong>.
        </div>
      </section>

      {/* 2. Free Delivery Sync, Radius, Slabs & Taxes */}
      <section className="border border-line bg-card p-6 sm:p-8">
        <div className="border-b border-line pb-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-brass">
            D2C Cart &amp; Billing Rules
          </p>
          <h2 className="mt-1 font-serif text-2xl font-medium text-ink">
            Free Delivery Bar, Radius Slabs, Packaging &amp; GST
          </h2>
        </div>

        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="free-del" className="label">
              Free Delivery Above (₹)
            </label>
            <input
              id="free-del"
              type="number"
              min={0}
              step={1}
              value={draft.free_delivery_above}
              onChange={(e) => setField("free_delivery_above", Number(e.target.value))}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="max-rad" className="label">
              Max Radius (km)
            </label>
            <input
              id="max-rad"
              type="number"
              min={1}
              step={0.5}
              value={draft.max_delivery_radius_km}
              onChange={(e) => setField("max_delivery_radius_km", Number(e.target.value))}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="pkg-fee" className="label">
              Packaging Fee (₹)
            </label>
            <input
              id="pkg-fee"
              type="number"
              min={0}
              value={draft.packaging_fee}
              onChange={(e) => setField("packaging_fee", Number(e.target.value))}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="gst-pct" className="label">
              GST (%)
            </label>
            <input
              id="gst-pct"
              type="number"
              min={0}
              step={0.5}
              value={draft.gst_percent}
              onChange={(e) => setField("gst_percent", Number(e.target.value))}
              className="field"
            />
          </div>
        </div>

        {/* Distance Slabs Table */}
        <div className="mt-7">
          <div className="flex items-center justify-between">
            <p className="label mb-0">Distance Delivery Slabs</p>
            <button
              type="button"
              onClick={addSlab}
              className="inline-flex items-center gap-1.5 border border-ink px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink hover:bg-ink hover:text-cream"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Slab
            </button>
          </div>

          <div className="mt-3 space-y-2.5">
            {draft.delivery_slabs.map((slab, idx) => (
              <div
                key={idx}
                className="grid grid-cols-2 gap-3 border border-line bg-cream/60 p-3 sm:grid-cols-5 sm:items-end"
              >
                <div>
                  <label className="text-[10px] font-semibold uppercase tracking-[0.14em] text-subtle">
                    Min km
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={0.5}
                    value={slab.min_km}
                    onChange={(e) => updateSlab(idx, "min_km", Number(e.target.value))}
                    className="field mt-1 h-9 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-semibold uppercase tracking-[0.14em] text-subtle">
                    Max km
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={0.5}
                    value={slab.max_km}
                    onChange={(e) => updateSlab(idx, "max_km", Number(e.target.value))}
                    className="field mt-1 h-9 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-semibold uppercase tracking-[0.14em] text-subtle">
                    Delivery Fee (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={slab.fee}
                    onChange={(e) => updateSlab(idx, "fee", Number(e.target.value))}
                    className="field mt-1 h-9 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-semibold uppercase tracking-[0.14em] text-subtle">
                    Min Order (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={slab.min_order}
                    onChange={(e) => updateSlab(idx, "min_order", Number(e.target.value))}
                    className="field mt-1 h-9 text-sm"
                  />
                </div>
                <div className="col-span-2 flex justify-end sm:col-span-1">
                  <button
                    type="button"
                    disabled={draft.delivery_slabs.length <= 1}
                    onClick={() => removeSlab(idx)}
                    className="inline-flex h-9 items-center gap-1.5 border border-line bg-card px-3 text-xs text-muted hover:border-red-800 hover:text-red-800 disabled:opacity-40"
                    aria-label={`Remove delivery slab ${idx + 1}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Brand Identity, Licences & Maps */}
      <section className="border border-line bg-card p-6 sm:p-8">
        <div className="border-b border-line pb-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-brass">
            Brand, Compliance &amp; Location
          </p>
          <h2 className="mt-1 font-serif text-2xl font-medium text-ink">
            Restaurant Profile, FSSAI/GSTIN &amp; Map Links
          </h2>
        </div>

        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="s-name" className="label">
              Restaurant Name
            </label>
            <input
              id="s-name"
              type="text"
              value={draft.restaurant_name}
              onChange={(e) => setField("restaurant_name", e.target.value)}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="s-tagline" className="label">
              Brand Tagline
            </label>
            <input
              id="s-tagline"
              type="text"
              value={draft.tagline}
              onChange={(e) => setField("tagline", e.target.value)}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="s-phone" className="label">
              Phone / WhatsApp Number
            </label>
            <input
              id="s-phone"
              type="text"
              value={draft.phone}
              onChange={(e) => setField("phone", e.target.value)}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="s-email" className="label">
              Contact Email
            </label>
            <input
              id="s-email"
              type="email"
              value={draft.email}
              onChange={(e) => setField("email", e.target.value)}
              className="field"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="s-address" className="label">
              Full Street Address
            </label>
            <input
              id="s-address"
              type="text"
              value={draft.address}
              onChange={(e) => setField("address", e.target.value)}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="s-lat" className="label">
              Latitude
            </label>
            <input
              id="s-lat"
              type="number"
              step="0.0001"
              value={draft.lat}
              onChange={(e) => setField("lat", Number(e.target.value))}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="s-lng" className="label">
              Longitude
            </label>
            <input
              id="s-lng"
              type="number"
              step="0.0001"
              value={draft.lng}
              onChange={(e) => setField("lng", Number(e.target.value))}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="s-gstin" className="label">
              GSTIN
            </label>
            <input
              id="s-gstin"
              type="text"
              value={draft.gstin}
              onChange={(e) => setField("gstin", e.target.value.toUpperCase())}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="s-fssai" className="label">
              FSSAI Licence No.
            </label>
            <input
              id="s-fssai"
              type="text"
              value={draft.fssai_no}
              onChange={(e) => setField("fssai_no", e.target.value)}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="s-ig" className="label">
              Instagram URL
            </label>
            <input
              id="s-ig"
              type="url"
              value={draft.instagram_url}
              onChange={(e) => setField("instagram_url", e.target.value)}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="s-grev" className="label">
              Google Review URL
            </label>
            <input
              id="s-grev"
              type="url"
              value={draft.google_review_url}
              onChange={(e) => setField("google_review_url", e.target.value)}
              className="field"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="s-gmap" className="label">
              Google Maps Embed URL
            </label>
            <input
              id="s-gmap"
              type="url"
              value={draft.google_maps_embed_url}
              onChange={(e) => setField("google_maps_embed_url", e.target.value)}
              className="field"
            />
          </div>
        </div>
      </section>

      <div className="flex justify-end">
        <button type="submit" disabled={isBusy} className="btn btn-primary">
          <Save className="h-4 w-4" />
          Save All Settings
        </button>
      </div>
    </form>
  );
}
