"use client";

import { useEffect, useRef, useState } from "react";
import { Crosshair, Loader2, MapPin, Search, X } from "lucide-react";
import "leaflet/dist/leaflet.css";
import { cn } from "@/lib/format";

export interface MapPreset {
  id: string;
  name: string;
  areaHint: string;
  lat: number;
  lng: number;
}

export const HYDERABAD_NEIGHBORHOOD_PRESETS: MapPreset[] = [
  {
    id: "dilsukhnagar",
    name: "Dilsukhnagar",
    areaHint: "1.2 km",
    lat: 17.3765,
    lng: 78.5326,
  },
  {
    id: "malakpet",
    name: "Malakpet",
    areaHint: "2.9 km",
    lat: 17.3788,
    lng: 78.4995,
  },
  {
    id: "kothapet",
    name: "Kothapet",
    areaHint: "3.4 km",
    lat: 17.3712,
    lng: 78.5566,
  },
  {
    id: "lb-nagar",
    name: "LB Nagar",
    areaHint: "5.2 km",
    lat: 17.3457,
    lng: 78.5675,
  },
  {
    id: "nagole",
    name: "Nagole",
    areaHint: "6.8 km",
    lat: 17.378,
    lng: 78.5878,
  },
];

interface NominatimSearchHit {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
}

export type PinSource = "gps" | "map" | "search" | "preset";

interface LeafletMapPickerProps {
  originLat: number;
  originLng: number;
  maxRadiusKm: number;
  lat: number;
  lng: number;
  pinLocked: boolean;
  pinSource: PinSource | "none";
  selectedPresetId: string;
  onSelectLocation: (coords: {
    lat: number;
    lng: number;
    label: string;
    presetId?: string;
    source: PinSource;
  }) => void;
}

const DELIVERY_PIN_SVG = `
<svg width="34" height="44" viewBox="0 0 34 44" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M17 1C8.716 1 2 7.716 2 16C2 26.8 15.2 41.2 16.25 42.32C16.65 42.75 17.35 42.75 17.75 42.32C18.8 41.2 32 26.8 32 16C32 7.716 25.284 1 17 1Z" fill="#B45309" stroke="#1C1917" stroke-width="2"/>
  <circle cx="17" cy="16" r="5.5" fill="#FAF7F2" stroke="#1C1917" stroke-width="1.5"/>
</svg>
`;

const ORIGIN_PIN_HTML = `
<div style="width:28px;height:28px;border-radius:9999px;background:#1C1917;color:#FAF7F2;border:2px solid #B45309;display:flex;align-items:center;justify-content:center;font-family:Georgia,serif;font-size:11px;font-weight:700;letter-spacing:0.04em;box-shadow:0 2px 6px rgba(28,25,23,0.35);">PK</div>
`;

export default function LeafletMapPicker({
  originLat,
  originLng,
  maxRadiusKm,
  lat,
  lng,
  pinLocked,
  pinSource,
  selectedPresetId,
  onSelectLocation,
}: LeafletMapPickerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const customerMarkerRef = useRef<import("leaflet").Marker | null>(null);
  const mountedRef = useRef(true);
  const onSelectRef = useRef(onSelectLocation);
  onSelectRef.current = onSelectLocation;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const [mapReady, setMapReady] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [results, setResults] = useState<NominatimSearchHit[]>([]);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  // Initialize Leaflet dynamically on client mount
  useEffect(() => {
    let cancelled = false;

    async function initMap() {
      const L = (await import("leaflet")).default;
      if (cancelled || !containerRef.current) return;

      // Guard against leftover Leaflet instance in React 19 StrictMode
      const container = containerRef.current as HTMLDivElement & { _leaflet_id?: number };
      if (container._leaflet_id) {
        container._leaflet_id = undefined;
      }

      const map = L.map(container, {
        center: [lat || originLat, lng || originLng],
        zoom: 14,
        zoomControl: true,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 19,
      }).addTo(map);

      // Delivery radius ring around Priya's Kitchen (Dilsukhnagar)
      L.circle([originLat, originLng], {
        radius: maxRadiusKm * 1000,
        color: "#B45309",
        weight: 1.5,
        dashArray: "6 6",
        fillColor: "#B45309",
        fillOpacity: 0.05,
      }).addTo(map);

      // Restaurant Origin Marker (non-draggable)
      const originIcon = L.divIcon({
        className: "pk-origin-pin",
        html: ORIGIN_PIN_HTML,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });
      L.marker([originLat, originLng], {
        icon: originIcon,
        interactive: true,
        title: "Priya's Kitchen (Dilsukhnagar)",
      })
        .addTo(map)
        .bindPopup("<strong>Priya's Kitchen</strong><br/>Dilsukhnagar, Hyderabad");

      // Customer Delivery Draggable Marker (custom Brass/Espresso SVG)
      const deliveryIcon = L.divIcon({
        className: "pk-delivery-pin",
        html: DELIVERY_PIN_SVG,
        iconSize: [34, 44],
        iconAnchor: [17, 42],
      });

      const marker = L.marker([lat, lng], {
        icon: deliveryIcon,
        draggable: true,
        title: "Drag pin to your delivery entrance",
      }).addTo(map);

      marker.on("dragend", () => {
        const pos = marker.getLatLng();
        setResults([]);
        setSearchError(null);
        setGpsError(null);
        onSelectRef.current({
          lat: Number(pos.lat.toFixed(6)),
          lng: Number(pos.lng.toFixed(6)),
          label: "Pinned map location",
          presetId: "custom",
          source: "map",
        });
      });

      map.on("click", (ev: import("leaflet").LeafletMouseEvent) => {
        const nextLat = Number(ev.latlng.lat.toFixed(6));
        const nextLng = Number(ev.latlng.lng.toFixed(6));
        marker.setLatLng([nextLat, nextLng]);
        setResults([]);
        setSearchError(null);
        setGpsError(null);
        onSelectRef.current({
          lat: nextLat,
          lng: nextLng,
          label: "Pinned map location",
          presetId: "custom",
          source: "map",
        });
      });

      mapRef.current = map;
      customerMarkerRef.current = marker;
      setMapReady(true);

      // Ensure tiles settle cleanly after layout render
      window.setTimeout(() => {
        if (!cancelled) map.invalidateSize();
      }, 120);
    }

    initMap();

    return () => {
      cancelled = true;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      customerMarkerRef.current = null;
    };
    // Initialize map once per mount; subsequent lat/lng updates sync via effect below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [originLat, originLng, maxRadiusKm]);

  // Sync external pin updates (from presets, search, or GPS) to Leaflet marker & viewport
  useEffect(() => {
    if (!mapRef.current || !customerMarkerRef.current) return;
    const current = customerMarkerRef.current.getLatLng();
    if (
      Math.abs(current.lat - lat) > 0.00001 ||
      Math.abs(current.lng - lng) > 0.00001
    ) {
      customerMarkerRef.current.setLatLng([lat, lng]);
      const targetZoom =
        pinSource === "gps" || pinSource === "search"
          ? Math.max(mapRef.current.getZoom(), 16)
          : mapRef.current.getZoom();
      mapRef.current.setView([lat, lng], targetZoom, { animate: true });
    }
  }, [lat, lng, pinSource]);

  /* ------------------------------------------------------------------ */
  /* Free Nominatim Address Search                                      */
  /* ------------------------------------------------------------------ */
  const handleSearch = async () => {
    const q = searchQuery.trim();
    if (q.length < 3) {
      setSearchError("Enter at least 3 characters (e.g. Chaitanyapuri, Malakpet, LB Nagar).");
      return;
    }

    setSearchError(null);
    setSearching(true);
    try {
      const biasedQuery = q.toLowerCase().includes("hyderabad") ? q : `${q}, Hyderabad`;
      const url = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=in&limit=5&q=${encodeURIComponent(
        biasedQuery,
      )}`;
      const res = await fetch(url, {
        headers: { Accept: "application/json" },
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as NominatimSearchHit[];
      if (!mountedRef.current) return;
      const validHits = data.filter(
        (hit) => Number.isFinite(Number(hit.lat)) && Number.isFinite(Number(hit.lon)),
      );
      setResults(validHits);
      if (validHits.length === 0) {
        setSearchError(
          "No matching Hyderabad locations found. Try dragging the pin on the map or picking a preset.",
        );
      }
    } catch {
      if (!mountedRef.current) return;
      setSearchError(
        "Address lookup is temporarily busy. Tap directly on the map or pick a neighbourhood below.",
      );
    } finally {
      if (mountedRef.current) setSearching(false);
    }
  };

  /* ------------------------------------------------------------------ */
  /* Browser GPS + Nominatim Reverse Geocode                            */
  /* ------------------------------------------------------------------ */
  const handleUseGps = () => {
    setGpsError(null);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsError("GPS geolocation is not supported in this browser.");
      return;
    }

    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const nextLat = Number(pos.coords.latitude.toFixed(6));
        const nextLng = Number(pos.coords.longitude.toFixed(6));
        let label = "Current GPS Location";

        try {
          const revRes = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${nextLat}&lon=${nextLng}`,
            { headers: { Accept: "application/json" } },
          );
          if (revRes.ok) {
            const revData = (await revRes.json()) as {
              display_name?: string;
              address?: {
                suburb?: string;
                neighbourhood?: string;
                road?: string;
                city?: string;
              };
            };
            const parts = [
              revData.address?.road,
              revData.address?.neighbourhood ?? revData.address?.suburb,
              revData.address?.city,
            ].filter(Boolean);
            if (parts.length > 0) {
              label = parts.join(", ");
            } else if (revData.display_name) {
              label = revData.display_name.split(",").slice(0, 3).join(",").trim();
            }
          }
        } catch {
          // Keep fallback GPS label if reverse geocode fails
        }

        if (!mountedRef.current) return;
        setGpsLoading(false);
        setResults([]);
        if (mapRef.current && customerMarkerRef.current) {
          customerMarkerRef.current.setLatLng([nextLat, nextLng]);
          mapRef.current.setView([nextLat, nextLng], Math.max(mapRef.current.getZoom(), 16), {
            animate: true,
          });
        }
        onSelectRef.current({
          lat: nextLat,
          lng: nextLng,
          label,
          presetId: "gps",
          source: "gps",
        });
      },
      (err) => {
        if (!mountedRef.current) return;
        setGpsLoading(false);
        setGpsError(
          err.code === 1
            ? "Location permission denied. Tap the map or select a Hyderabad neighbourhood below."
            : "Could not lock high-accuracy GPS signal. Tap the map or select a neighbourhood below.",
        );
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
    );
  };

  return (
    <div className="space-y-3.5">
      {/* Nominatim Address Search + GPS Trigger */}
      <div className="flex flex-col gap-2.5 sm:flex-row">
        <div className="relative flex flex-1 gap-2">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle"
              strokeWidth={1.75}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (searchError) setSearchError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void handleSearch();
                }
              }}
              placeholder="Search Hyderabad road, colony or landmark..."
              aria-label="Search delivery address"
              className="field pl-9 pr-8 text-sm"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setResults([]);
                  setSearchError(null);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-subtle hover:text-ink"
                aria-label="Clear address search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={handleSearch}
            disabled={searching}
            className="btn btn-outline shrink-0 px-4"
          >
            {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : "Search"}
          </button>
        </div>

          <button
            type="button"
            onClick={handleUseGps}
            disabled={gpsLoading}
            className="btn btn-brass shrink-0 px-4"
          >
            {gpsLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Crosshair className="h-4 w-4" />
            )}
            Use My Exact GPS Location
          </button>
      </div>

      {/* Nominatim Search Results Dropdown */}
      {results.length > 0 && (
        <ul className="divide-y divide-line border border-line-strong bg-cream/70">
          {results.map((hit) => (
            <li key={hit.place_id}>
              <button
                type="button"
                onClick={() => {
                  const nextLat = Number(Number(hit.lat).toFixed(6));
                  const nextLng = Number(Number(hit.lon).toFixed(6));
                  const shortLabel = hit.display_name
                    .split(",")
                    .slice(0, 3)
                    .join(",")
                    .trim();
                  setResults([]);
                  setSearchQuery(shortLabel);
                  onSelectLocation({
                    lat: nextLat,
                    lng: nextLng,
                    label: shortLabel,
                    presetId: "search",
                    source: "search",
                  });
                }}
                className="flex w-full items-start gap-2.5 px-3.5 py-2.5 text-left text-xs transition-colors hover:bg-brass-tint"
              >
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brass" />
                <span className="line-clamp-2 text-ink">{hit.display_name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {searchError && <p className="text-xs font-medium text-amber-900">{searchError}</p>}
      {gpsError && <p className="text-xs font-medium text-amber-900">{gpsError}</p>}

      {/* Interactive OpenStreetMap / Leaflet Canvas */}
      <div className="relative overflow-hidden border border-line-strong bg-sand">
        <div
          ref={containerRef}
          className="z-0 h-72 w-full"
          aria-label="Interactive Hyderabad delivery map — click or drag pin to set location"
        />
        {!mapReady && (
          <div className="absolute inset-0 flex items-center justify-center bg-sand/80 text-xs text-muted">
            Loading interactive map...
          </div>
        )}
      </div>

      <p className="text-[11px] text-subtle">
        {pinLocked
          ? "Drag the brass pin or click anywhere on the map to adjust your gate/building entrance ("
          : "Tap 'Use My Exact GPS Location', search your street, or click the map to lock your drop pin ("}
        <span className="font-mono">
          {lat.toFixed(5)}, {lng.toFixed(5)}
        </span>
        ). Dashed circle shows our {maxRadiusKm} km delivery zone.
      </p>

      {/* Quick Hyderabad Preset Fallback Chips */}
      <div>
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-subtle">
          Quick Hyderabad Neighbourhoods
        </p>
        <div className="flex flex-wrap gap-2">
          {HYDERABAD_NEIGHBORHOOD_PRESETS.map((preset) => {
            const active = selectedPresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setResults([]);
                  setSearchError(null);
                  setGpsError(null);
                  onSelectLocation({
                    lat: preset.lat,
                    lng: preset.lng,
                    label: preset.name,
                    presetId: preset.id,
                    source: "preset",
                  });
                }}
                aria-pressed={active}
                className={cn(
                  "inline-flex items-center gap-1.5 border px-3 py-1.5 text-xs transition-colors",
                  active
                    ? "border-brass bg-brass-tint font-semibold text-ink"
                    : "border-line-strong bg-cream/50 font-medium text-muted hover:border-ink hover:text-ink",
                )}
              >
                <span>{preset.name}</span>
                <span className="text-[10.5px] text-subtle">({preset.areaHint})</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
