import React, { useEffect, useRef, useState, useMemo, useCallback } from "react";
import { formatCurrency } from "@/api";
import { X, ArrowUpRight, TrendingUp, TrendingDown, MapPin } from "lucide-react";

/**
 * NorwayOverviewMap — Snap Map–inspired dark company map.
 * - Dark satellite / CartoDB DarkMatter tiles
 * - Glowing circular avatar "bitmoji-style" pins with company initials
 * - Pulsing hot-zone rings for #1 company
 * - Cluster badges with warm glow
 * - Floating dark-glass card on tap
 */

// Deterministic color palette (matches leaderboard identity system)
const SNAP_PALETTE = [
  "#FF6B6B", "#FF9F43", "#FECA57", "#48DBFB",
  "#54A0FF", "#5F27CD", "#FF9FF3", "#1DD1A1",
  "#C8D6E5", "#EE5A24", "#009432", "#0652DD",
];

function getAvatarColor(orgNumber) {
  if (!orgNumber) return SNAP_PALETTE[0];
  const digits = String(orgNumber).replace(/\D/g, "");
  let hash = 0;
  for (let i = 0; i < digits.length; i++) {
    hash = (hash * 31 + digits.charCodeAt(i)) >>> 0;
  }
  return SNAP_PALETTE[hash % SNAP_PALETTE.length];
}

function getInitials(name) {
  if (!name) return "?";
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export default function NorwayOverviewMap({ items = [], onSelectCompany }) {
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersGroupRef = useRef(null);

  const [geocoded, setGeocoded] = useState([]);
  const [progress, setProgress] = useState(0);
  const [mapReady, setMapReady] = useState(false);
  const [selectedCompany, setSelectedCompany] = useState(null);

  // Norwegian city coordinate table
  const CITY_COORDS = {
    stavanger:    { lat: 58.9700, lon: 5.7331 },
    oslo:         { lat: 59.9139, lon: 10.7522 },
    lysaker:      { lat: 59.9133, lon: 10.6406 },
    baerum:       { lat: 59.8920, lon: 10.5253 },
    "bærum":      { lat: 59.8920, lon: 10.5253 },
    sandefjord:   { lat: 59.1312, lon: 10.2167 },
    bergen:       { lat: 60.3913, lon: 5.3221 },
    trondheim:    { lat: 63.4305, lon: 10.3951 },
    kristiansand: { lat: 58.1599, lon: 8.0182 },
    "tromsø":     { lat: 69.6492, lon: 18.9553 },
    tromso:       { lat: 69.6492, lon: 18.9553 },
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
  };

  const itemsWithAddress = useMemo(
    () => items.filter((i) => i.city || i.municipality || i.street_address),
    [items]
  );

  // Geocode pass
  useEffect(() => {
    if (itemsWithAddress.length === 0) return;
    let cancelled = false;

    async function geocodeAll() {
      const results = [];
      const toFetch = [];

      itemsWithAddress.forEach((item, idx) => {
        const cityKey = (item.city || item.municipality || "").toLowerCase().trim();
        if (CITY_COORDS[cityKey]) {
          const hash = String(item.org_number || idx)
            .split("")
            .reduce((a, c) => a + c.charCodeAt(0), 0);
          const jLat = ((hash % 17) - 8) * 0.0035;
          const jLon = (((hash * 7) % 17) - 8) * 0.0055;
          results.push({
            ...item,
            lat: CITY_COORDS[cityKey].lat + jLat,
            lon: CITY_COORDS[cityKey].lon + jLon,
          });
        } else {
          toFetch.push(item);
        }
      });

      setGeocoded([...results]);
      setProgress(Math.round((results.length / itemsWithAddress.length) * 100));

      for (let i = 0; i < toFetch.length; i++) {
        if (cancelled) break;
        const item = toFetch[i];
        const addr = [item.city || item.municipality, "Norway"].filter(Boolean).join(", ");
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(addr)}&format=json&limit=1`,
            { headers: { "User-Agent": "NorwayCompanyIntelligence/1.0" } }
          );
          const data = await res.json();
          if (data && data.length > 0) {
            results.push({
              ...item,
              lat: parseFloat(data[0].lat),
              lon: parseFloat(data[0].lon),
            });
          }
        } catch (_) {}
        if (!cancelled) {
          setGeocoded([...results]);
          setProgress(Math.round((results.length / itemsWithAddress.length) * 100));
        }
        await new Promise((r) => setTimeout(r, 400));
      }
    }

    geocodeAll();
    return () => { cancelled = true; };
  }, [itemsWithAddress]);

  // Init Leaflet with Snap Map dark tiles
  useEffect(() => {
    if (!mapRef.current || mapInstanceRef.current) return;
    let cancelled = false;

    async function initMap() {
      const L = (await import("leaflet")).default;
      await import("leaflet/dist/leaflet.css");
      if (cancelled || !mapRef.current) return;

      const map = L.map(mapRef.current, {
        center: [64.0, 13.5],
        zoom: 5,
        minZoom: 4,
        maxZoom: 17,
        zoomControl: false,
        scrollWheelZoom: true,
        attributionControl: false,
      });

      // Snap Map dark tile — CartoDB DarkMatter
      L.tileLayer(
        "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
        { maxZoom: 19, subdomains: "abcd" }
      ).addTo(map);

      // Custom zoom control — bottom right
      L.control.zoom({ position: "bottomright" }).addTo(map);

      const markersGroup = L.layerGroup().addTo(map);
      markersGroupRef.current = markersGroup;
      mapInstanceRef.current = map;
      setMapReady(true);
    }

    initMap();

    return () => {
      cancelled = true;
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        setMapReady(false);
      }
    };
  }, []);

  // Render Snap Map–style markers
  const renderMarkers = useCallback(async () => {
    const map = mapInstanceRef.current;
    const group = markersGroupRef.current;
    if (!map || !group || geocoded.length === 0) return;

    const L = (await import("leaflet")).default;
    group.clearLayers();

    const zoom = map.getZoom();
    const clusterRadius = zoom >= 13 ? 14 : zoom >= 10 ? 24 : zoom >= 7 ? 34 : 42;

    // Build clusters
    const clusters = [];
    const visited = new Set();

    for (let i = 0; i < geocoded.length; i++) {
      if (visited.has(i)) continue;
      visited.add(i);
      const cluster = [geocoded[i]];
      const ptA = map.latLngToLayerPoint([geocoded[i].lat, geocoded[i].lon]);

      for (let j = i + 1; j < geocoded.length; j++) {
        if (visited.has(j)) continue;
        const ptB = map.latLngToLayerPoint([geocoded[j].lat, geocoded[j].lon]);
        if (Math.hypot(ptA.x - ptB.x, ptA.y - ptB.y) < clusterRadius) {
          visited.add(j);
          cluster.push(geocoded[j]);
        }
      }
      clusters.push(cluster);
    }

    clusters.forEach((cluster) => {
      if (cluster.length > 1) {
        // Cluster bubble
        const avgLat = cluster.reduce((s, c) => s + c.lat, 0) / cluster.length;
        const avgLon = cluster.reduce((s, c) => s + c.lon, 0) / cluster.length;
        const topColor = getAvatarColor(cluster[0].org_number);

        const icon = L.divIcon({
          className: "",
          html: `<div class="snap-cluster" style="--snap-color:${topColor}" title="${cluster.length} companies — click to expand">
            <div class="snap-cluster-ring"></div>
            <div class="snap-cluster-bubble">
              <span class="snap-cluster-count">+${cluster.length}</span>
            </div>
          </div>`,
          iconSize: [44, 44],
          iconAnchor: [22, 22],
        });

        const marker = L.marker([avgLat, avgLon], { icon }).addTo(group);
        marker.on("click", () => {
          const bounds = L.latLngBounds(cluster.map((c) => [c.lat, c.lon]));
          if (map.getZoom() < 15) {
            map.fitBounds(bounds.pad(0.4), { maxZoom: map.getZoom() + 3, animate: true, duration: 0.5 });
          } else {
            setSelectedCompany(cluster[0]);
          }
        });
      } else {
        // Single company — Snap Map avatar bubble
        const item = cluster[0];
        const color = getAvatarColor(item.org_number);
        const initials = getInitials(item.name);
        const isTop = item.rank <= 3;
        const isSelected = selectedCompany?.org_number === item.org_number;
        const profitable = (item.operating_profit ?? 0) >= 0;

        const glowColor = profitable ? "#1DD1A1" : "#FF6B6B";

        const html = `<div class="snap-pin ${isTop ? "snap-pin-top" : ""} ${isSelected ? "snap-pin-active" : ""}"
          style="--snap-color:${color};--snap-glow:${glowColor}"
          title="#${item.rank} ${item.name}">
          ${isTop ? `<div class="snap-pin-pulse"></div>` : ""}
          <div class="snap-pin-avatar">
            <span class="snap-pin-initials">${initials}</span>
          </div>
          <div class="snap-pin-tail"></div>
          ${item.rank === 1 ? `<div class="snap-pin-crown">👑</div>` : ""}
          ${isTop && item.rank > 1 ? `<div class="snap-pin-rank">#${item.rank}</div>` : ""}
        </div>`;

        const icon = L.divIcon({
          className: "",
          html,
          iconSize: isTop ? [52, 62] : [40, 50],
          iconAnchor: isTop ? [26, 62] : [20, 50],
        });

        const marker = L.marker([item.lat, item.lon], { icon }).addTo(group);
        marker.on("click", () => setSelectedCompany(item));
      }
    });
  }, [geocoded, selectedCompany]);

  useEffect(() => {
    if (!mapReady || !mapInstanceRef.current) return;
    const map = mapInstanceRef.current;
    renderMarkers();
    map.on("zoomend", renderMarkers);
    map.on("moveend", renderMarkers);
    return () => {
      map.off("zoomend", renderMarkers);
      map.off("moveend", renderMarkers);
    };
  }, [mapReady, renderMarkers]);

  const isProfitable = selectedCompany
    ? (selectedCompany.operating_profit ?? 0) >= 0
    : true;

  return (
    <div className="snap-map-root">
      {/* Map canvas */}
      <div ref={mapRef} className="snap-map-canvas" />

      {/* Top overlay — live status pill */}
      <div className="snap-map-status-pill">
        <span className="snap-live-dot" />
        <span>
          {progress < 100
            ? `Mapping… ${progress}%`
            : `${geocoded.length} enterprises pinned`}
        </span>
      </div>

      {/* Bottom-left: data source */}
      <div className="snap-map-attribution">
        BRREG data · CartoDB map
      </div>

      {/* Floating dark glass card on company select */}
      {selectedCompany && (
        <div className="snap-info-card snap-card-enter">
          <div className="snap-card-top">
            <div
              className="snap-card-avatar"
              style={{ background: getAvatarColor(selectedCompany.org_number) }}
            >
              {getInitials(selectedCompany.name)}
            </div>
            <div className="snap-card-id">
              <div className="snap-card-name">{selectedCompany.name}</div>
              <div className="snap-card-rank-row">
                <span className="snap-card-rank">
                  #{selectedCompany.rank < 10 ? "0" + selectedCompany.rank : selectedCompany.rank}
                </span>
                <span className="snap-card-location">
                  {selectedCompany.city || selectedCompany.municipality || "Norway"}
                </span>
              </div>
            </div>
            <button
              type="button"
              className="snap-card-close"
              onClick={() => setSelectedCompany(null)}
              aria-label="Close"
            >
              <X size={13} />
            </button>
          </div>

          <div className="snap-card-revenue">
            <span className="snap-card-rev-label">Annual Revenue</span>
            <span className="snap-card-rev-value">
              {formatCurrency(selectedCompany.revenue, selectedCompany.currency)}
            </span>
          </div>

          <div className="snap-card-chips">
            <span className="snap-chip">{selectedCompany.category_name || "Enterprise"}</span>
            <span className={`snap-chip ${isProfitable ? "snap-chip-up" : "snap-chip-down"}`}>
              {isProfitable
                ? <><TrendingUp size={10} /> +Profit</>
                : <><TrendingDown size={10} /> Loss</>}
            </span>
            <span className="snap-chip snap-chip-fy">FY {selectedCompany.financial_year || "2025"}</span>
          </div>

          <button
            type="button"
            className="snap-card-cta"
            onClick={() => onSelectCompany?.(selectedCompany.org_number)}
          >
            View Enterprise Profile
            <ArrowUpRight size={13} />
          </button>
        </div>
      )}
    </div>
  );
}
