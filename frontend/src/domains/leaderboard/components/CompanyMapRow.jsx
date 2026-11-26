import React, { useEffect, useRef, useState } from "react";
import { formatCurrency } from "@/api";
import { Layers, MapPin, ZoomIn, ZoomOut, Compass, ExternalLink } from "lucide-react";

// Robust Norwegian municipal & city coordinate lookup table
const NORWAY_CITY_COORDS = {
  stavanger:    { lat: 58.9700, lon: 5.7331 },
  oslo:         { lat: 59.9139, lon: 10.7522 },
  lysaker:      { lat: 59.9133, lon: 10.6406 },
  baerum:       { lat: 59.8920, lon: 10.5253 },
  "bærum":      { lat: 59.8920, lon: 10.5253 },
  sandefjord:   { lat: 59.1312, lon: 10.2167 },
  bergen:       { lat: 60.3913, lon: 5.3221 },
  trondheim:    { lat: 63.4305, lon: 10.3951 },
  kristiansand: { lat: 58.1599, lon: 8.0182 },
  tromso:       { lat: 69.6492, lon: 18.9553 },
  "tromsø":     { lat: 69.6492, lon: 18.9553 },
  drammen:      { lat: 59.7441, lon: 10.2045 },
  fredrikstad:  { lat: 59.2181, lon: 10.9298 },
  kongsberg:    { lat: 59.6686, lon: 9.6502 },
  alesund:      { lat: 62.4722, lon: 6.1495 },
  "ålesund":    { lat: 62.4722, lon: 6.1495 },
  haugesund:    { lat: 59.4138, lon: 5.2680 },
  porsgrunn:    { lat: 59.1405, lon: 9.6561 },
  skien:        { lat: 59.2096, lon: 9.6090 },
  molde:        { lat: 62.7372, lon: 7.1607 },
  bodo:         { lat: 67.2804, lon: 14.4049 },
  "bodø":       { lat: 67.2804, lon: 14.4049 },
  asker:        { lat: 59.8336, lon: 10.4378 },
  fornebu:      { lat: 59.8967, lon: 10.6263 },
  hamar:        { lat: 60.7945, lon: 11.0679 },
  moss:         { lat: 59.4340, lon: 10.6577 },
  halden:       { lat: 59.1224, lon: 11.3875 },
  lillehammer:  { lat: 61.1153, lon: 10.4662 },
  sandnes:      { lat: 58.8524, lon: 5.7352 },
  arendal:      { lat: 58.4615, lon: 8.7725 },
  sarpsborg:    { lat: 59.2839, lon: 11.1096 },
  larvik:       { lat: 59.0533, lon: 10.0271 },
  harstad:      { lat: 68.7984, lon: 16.5419 },
  kristiansund: { lat: 63.1105, lon: 7.7280 },
  gjovik:       { lat: 60.7954, lon: 10.6917 },
  "gjøvik":     { lat: 60.7954, lon: 10.6917 },
};

const GOOGLE_TILE_URLS = {
  roadmap: "https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}",
  satellite: "https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}",
};

/**
 * CompanyMapRow — Google Maps embed for individual company profiles and leaderboard rows.
 * Features:
 * - Authentic Google Maps tiles (Roadmap & Satellite modes)
 * - Cascading geocoding with guaranteed municipal fallback (never displays blank error)
 * - Smooth scroll-wheel roll zooming & pan controls
 * - Google company pin with rank badge and popup card
 */
export default function CompanyMapRow({
  address,
  municipality,
  city,
  companyName,
  revenue,
  currency = "NOK",
  orgNumber,
  rank,
  profitable,
  scrollWheelZoom = false,
}) {
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const tileLayerRef = useRef(null);
  const [status, setStatus] = useState("loading"); // "loading" | "ready"
  const [mapType, setMapType] = useState("roadmap");

  // Determine fallback coordinate from municipality or city lookup
  const getFallbackCoord = () => {
    const keys = [
      (city || "").toLowerCase().trim(),
      (municipality || "").toLowerCase().trim(),
      ...((address || "").toLowerCase().split(/[\s,]+/).filter(Boolean)),
    ];
    for (const k of keys) {
      if (NORWAY_CITY_COORDS[k]) return NORWAY_CITY_COORDS[k];
    }
    // General center of Norway
    return { lat: 59.9139, lon: 10.7522 }; // Oslo default
  };

  useEffect(() => {
    if (!mapRef.current) return;
    if (mapInstanceRef.current) return;

    let cancelled = false;

    async function init() {
      try {
        const L = (await import("leaflet")).default;
        await import("leaflet/dist/leaflet.css");

        if (cancelled || !mapRef.current) return;

        let latNum = null;
        let lonNum = null;

        // 1. Try Nominatim Geocoding
        if (address) {
          try {
            const cleanQuery = address.replace(/[^\w\s\d,.-]/gi, "").trim();
            const encoded = encodeURIComponent(`${cleanQuery}, Norway`);
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 2500);

            const geoRes = await fetch(
              `https://nominatim.openstreetmap.org/search?q=${encoded}&format=json&limit=1`,
              {
                headers: { "User-Agent": "NorwayIntelligence/2.0" },
                signal: controller.signal,
              }
            );
            clearTimeout(timeoutId);

            if (geoRes.ok) {
              const geoData = await geoRes.json();
              if (Array.isArray(geoData) && geoData.length > 0) {
                latNum = parseFloat(geoData[0].lat);
                lonNum = parseFloat(geoData[0].lon);
              }
            }
          } catch {
            // Network or timeout: fall back gracefully
          }
        }

        // 2. Guaranteed Municipal/City fallback if street geocoding failed
        if (latNum == null || lonNum == null || isNaN(latNum) || isNaN(lonNum)) {
          const fallback = getFallbackCoord();
          latNum = fallback.lat;
          lonNum = fallback.lon;
        }

        if (cancelled || !mapRef.current) return;

        // Initialize Leaflet map with Google Maps tiles & mouse roll control
        const map = L.map(mapRef.current, {
          center: [latNum, lonNum],
          zoom: 14,
          minZoom: 4,
          maxZoom: 20,
          zoomControl: false,
          scrollWheelZoom: Boolean(scrollWheelZoom), // Prevent page scroll capture
          wheelDebounceTime: 40,
          wheelPxPerZoomLevel: 60,
          attributionControl: false,
        });

        const initialTile = L.tileLayer(GOOGLE_TILE_URLS.roadmap, {
          maxZoom: 20,
          subdomains: ["0", "1", "2", "3"],
          attribution: "© Google",
        }).addTo(map);

        tileLayerRef.current = initialTile;

        // Custom Google Pin with Company Initial and Rank
        const pinColor = profitable === true ? "#16A34A" : profitable === false ? "#DC2626" : "#2563EB";
        const initial = companyName ? companyName.trim().charAt(0).toUpperCase() : "NO";

        const markerHtml = `
          <div class="gmap-company-pin pin-selected" style="--pin-color:${pinColor}; cursor:pointer;">
            <div class="gmap-pin-core">
              <span class="gmap-pin-initials">${initial}</span>
              ${rank ? `<span class="gmap-pin-rank">#${rank}</span>` : ""}
            </div>
            <div class="gmap-pin-stem"></div>
          </div>
        `;

        const icon = L.divIcon({
          className: "",
          html: markerHtml,
          iconSize: [44, 48],
          iconAnchor: [22, 44],
        });

        const popup = L.popup({
          closeButton: true,
          className: "gmap-custom-leaflet-popup",
          offset: [0, -40],
        }).setContent(`
          <div style="font-family: Inter, sans-serif; padding: 4px 6px; min-width: 170px;">
            <div style="font-size: 0.62rem; font-weight: 800; color: #2563EB; font-family: monospace;">RANK #${rank || "N/A"}</div>
            <div style="font-size: 0.82rem; font-weight: 700; color: #0F172A; margin: 2px 0 4px;">${companyName || "Company"}</div>
            ${revenue != null ? `<div style="font-size: 0.74rem; font-weight: 700; color: #16A34A; font-family: monospace;">${formatCurrency(revenue, currency)}</div>` : ""}
            <div style="font-size: 0.65rem; color: #64748B; margin-top: 2px;">${address || "Norway"}</div>
          </div>
        `);

        L.marker([latNum, lonNum], { icon })
          .addTo(map)
          .bindPopup(popup)
          .openPopup();

        mapInstanceRef.current = map;
        setStatus("ready");

        setTimeout(() => {
          if (!cancelled && mapInstanceRef.current) {
            mapInstanceRef.current.invalidateSize();
          }
        }, 150);
        setTimeout(() => {
          if (!cancelled && mapInstanceRef.current) {
            mapInstanceRef.current.invalidateSize();
          }
        }, 450);
      } catch {
        if (!cancelled) setStatus("ready");
      }
    }

    init();

    let resizeObserver = null;
    if (mapRef.current && window.ResizeObserver) {
      resizeObserver = new ResizeObserver(() => {
        if (mapInstanceRef.current) {
          mapInstanceRef.current.invalidateSize();
        }
      });
      resizeObserver.observe(mapRef.current);
    }

    return () => {
      cancelled = true;
      if (resizeObserver) resizeObserver.disconnect();
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [address, municipality, city, companyName, revenue, currency, rank, profitable, orgNumber]);

  // Handle Layer Toggle
  const handleToggleMapType = (type) => {
    setMapType(type);
    if (tileLayerRef.current && GOOGLE_TILE_URLS[type]) {
      tileLayerRef.current.setUrl(GOOGLE_TILE_URLS[type]);
    }
  };

  return (
    <div className="company-map-wrapper" style={{ position: "relative", width: "100%", height: "100%", borderRadius: 10, overflow: "hidden" }}>
      <div ref={mapRef} style={{ width: "100%", height: "100%" }} />

      {/* Google Map Type Switcher (Top-Right) */}
      <div
        className="google-map-type-selector"
        style={{ position: "absolute", top: 10, right: 10, zIndex: 500 }}
      >
        <button
          type="button"
          className={`google-map-type-btn ${mapType === "roadmap" ? "active" : ""}`}
          onClick={() => handleToggleMapType("roadmap")}
          style={{ padding: "4px 9px", fontSize: "0.68rem" }}
        >
          Map
        </button>
        <button
          type="button"
          className={`google-map-type-btn ${mapType === "satellite" ? "active" : ""}`}
          onClick={() => handleToggleMapType("satellite")}
          style={{ padding: "4px 9px", fontSize: "0.68rem" }}
        >
          Satellite
        </button>
      </div>

      {/* Google Maps Watermark (Bottom-Left) */}
      <div
        className="google-maps-attribution"
        style={{ position: "absolute", bottom: 8, left: 10, zIndex: 500 }}
      >
        <span className="google-logo-text" style={{ fontSize: "0.80rem" }}>
          <span style={{ color: "#4285F4" }}>G</span>
          <span style={{ color: "#EA4335" }}>o</span>
          <span style={{ color: "#FBBC05" }}>o</span>
          <span style={{ color: "#4285F4" }}>g</span>
          <span style={{ color: "#34A853" }}>l</span>
          <span style={{ color: "#EA4335" }}>e</span>
        </span>
        <span className="google-maps-terms" style={{ fontSize: "0.55rem" }}>Maps · Roll enabled</span>
      </div>

      {status === "loading" && (
        <div
          className="map-placeholder"
          style={{ position: "absolute", inset: 0, pointerEvents: "none", background: "rgba(248, 250, 252, 0.8)", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}
        >
          <div className="status-dot" style={{ width: 8, height: 8 }} />
          <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>Locating {companyName}…</span>
        </div>
      )}
    </div>
  );
}
