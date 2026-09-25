import React, { useEffect, useRef, useState } from "react";
import { formatCurrency } from "../api";

/**
 * Expandable per-row map using Leaflet (lazy loaded).
 * Geocodes the company address via Nominatim (free OSM API).
 */
export default function CompanyMapRow({
  address,
  companyName,
  revenue,
  currency,
  orgNumber,
  rank,
  profitable,
}) {
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const [status, setStatus] = useState("loading"); // "loading" | "ready" | "error"

  useEffect(() => {
    if (!address || !mapRef.current) return;
    if (mapInstanceRef.current) return; // already initialised

    let cancelled = false;

    async function init() {
      try {
        // Lazy load leaflet
        const L = (await import("leaflet")).default;
        await import("leaflet/dist/leaflet.css");

        if (cancelled || !mapRef.current) return;

        // Geocode address via Nominatim
        const encoded = encodeURIComponent(`${address}, Norway`);
        const geoRes = await fetch(
          `https://nominatim.openstreetmap.org/search?q=${encoded}&format=json&limit=1`,
          { headers: { "User-Agent": "NorwayCompanyLeaderboard/1.0" } }
        );
        const geoData = await geoRes.json();

        if (cancelled || !mapRef.current) return;

        if (!geoData || geoData.length === 0) {
          setStatus("error");
          return;
        }

        const { lat, lon } = geoData[0];
        const latNum = parseFloat(lat);
        const lonNum = parseFloat(lon);

        // Fix Leaflet default icon issue in bundlers
        delete L.Icon.Default.prototype._getIconUrl;
        L.Icon.Default.mergeOptions({
          iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
          iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
          shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
        });

        const map = L.map(mapRef.current, {
          center: [latNum, lonNum],
          zoom: 13,
          zoomControl: true,
          scrollWheelZoom: false,
        });

        const isDark = document.body.classList.contains("dark") || document.documentElement.classList.contains("dark");
        const tileUrl = isDark
          ? "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}"
          : "https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}";

        L.tileLayer(tileUrl, {
          maxZoom: 18,
          attribution: false,
        }).addTo(map);

        const markerColor = profitable === true ? "var(--accent-emerald, #16A34A)" : profitable === false ? "var(--accent-rose, #DC2626)" : "var(--accent-blue, #2563EB)";

        const markerHtml = `
          <div class="map-company-pin ${profitable === true ? 'profit-up' : profitable === false ? 'profit-down' : ''}" style="width:28px;height:28px;">
            <span class="pin-rank">${rank || "?"}</span>
          </div>`;

        const icon = L.divIcon({ className: "custom-div-icon", html: markerHtml, iconSize: [28, 28], iconAnchor: [14, 14] });

        const popup = L.popup({ closeButton: false, className: "custom-leaflet-popup" }).setContent(`
          <div class="map-row-floating-card">
            <div class="map-card-rank font-mono">RANK #${rank || "?"}</div>
            <div class="map-card-name">${companyName}</div>
            <div class="map-card-rev-value font-mono">${formatCurrency(revenue, currency)}</div>
            <div class="map-card-meta">${address}</div>
          </div>
        `);

        L.marker([latNum, lonNum], { icon })
          .addTo(map)
          .bindPopup(popup)
          .openPopup();

        mapInstanceRef.current = map;
        setStatus("ready");
      } catch {
        if (!cancelled) setStatus("error");
      }
    }

    init();

    return () => {
      cancelled = true;
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [address, companyName, revenue, currency, rank, profitable, orgNumber]);

  return (
    <div className="company-map-wrapper">
      <div ref={mapRef} style={{ width: "100%", height: "100%" }} />
      {status === "loading" && (
        <div
          className="map-placeholder"
          style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
        >
          <div className="status-dot" style={{ width: 8, height: 8 }} />
          <span>Locating {companyName}…</span>
        </div>
      )}
      {status === "error" && (
        <div
          className="map-placeholder"
          style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
        >
          <span style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>
            Could not geocode location for "{address}"
          </span>
        </div>
      )}
    </div>
  );
}
