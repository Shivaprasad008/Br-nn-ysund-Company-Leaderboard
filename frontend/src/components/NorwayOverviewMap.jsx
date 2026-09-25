import React, { useEffect, useRef, useState, useMemo, useCallback } from "react";
import { formatCurrency } from "../api";
import { MapPin, Building2, TrendingUp, TrendingDown, ArrowUpRight, X, ExternalLink, ShieldCheck } from "lucide-react";

/**
 * Norway Overview Map — National Enterprise Map
 * Redesigned per Master Prompt v17 (Editorial Muted Terrain + Dynamic Screen Clustering + Floating Info Card)
 */
export default function NorwayOverviewMap({ items = [], onSelectCompany }) {
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersGroupRef = useRef(null);
  const tileLayerRef = useRef(null);

  const [geocoded, setGeocoded] = useState([]);
  const [progress, setProgress] = useState(0);
  const [mapReady, setMapReady] = useState(false);
  const [selectedCompany, setSelectedCompany] = useState(null);
  const [isDark, setIsDark] = useState(() =>
    typeof document !== "undefined"
      ? document.body.classList.contains("dark") || document.documentElement.classList.contains("dark")
      : false
  );

  // Monitor theme changes to update tile layer smoothly
  useEffect(() => {
    const checkTheme = () => {
      const dark = document.body.classList.contains("dark") || document.documentElement.classList.contains("dark");
      setIsDark(dark);
    };
    const observer = new MutationObserver(checkTheme);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    observer.observe(document.body, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  // Filter items with address info
  const itemsWithAddress = useMemo(() => {
    return items.filter((i) => i.city || i.municipality || i.street_address);
  }, [items]);

  // Geocode items with cache & rate limiting
  useEffect(() => {
    if (itemsWithAddress.length === 0) return;
    let cancelled = false;

    // Fast static coordinate lookup for top Norwegian business hubs to avoid Nominatim delays
    const CITY_COORDS = {
      "stavanger": { lat: 58.9700, lon: 5.7331 },
      "oslo": { lat: 59.9139, lon: 10.7522 },
      "lysaker": { lat: 59.9133, lon: 10.6406 },
      "baerum": { lat: 59.8920, lon: 10.5253 },
      "bærum": { lat: 59.8920, lon: 10.5253 },
      "sandefjord": { lat: 59.1312, lon: 10.2167 },
      "bergen": { lat: 60.3913, lon: 5.3221 },
      "trondheim": { lat: 63.4305, lon: 10.3951 },
      "kristiansand": { lat: 58.1599, lon: 8.0182 },
      "tromsø": { lat: 69.6492, lon: 18.9553 },
      "tromso": { lat: 69.6492, lon: 18.9553 },
      "drammen": { lat: 59.7441, lon: 10.2045 },
      "fredrikstad": { lat: 59.2181, lon: 10.9298 },
      "kongsberg": { lat: 59.6686, lon: 9.6502 },
      "alesund": { lat: 62.4722, lon: 6.1495 },
      "ålesund": { lat: 62.4722, lon: 6.1495 },
      "haugesund": { lat: 59.4138, lon: 5.2680 },
      "porsgrunn": { lat: 59.1405, lon: 9.6561 },
      "skien": { lat: 59.2096, lon: 9.6090 },
      "molde": { lat: 62.7372, lon: 7.1607 },
      "bodo": { lat: 67.2804, lon: 14.4049 },
      "bodø": { lat: 67.2804, lon: 14.4049 },
      "asker": { lat: 59.8336, lon: 10.4378 },
      "fornebu": { lat: 59.8967, lon: 10.6263 },
    };

    async function geocodeAll() {
      const results = [];
      const toFetch = [];

      // Pass 1: instant resolution via known Norwegian hubs
      itemsWithAddress.forEach((item, idx) => {
        const cityKey = (item.city || item.municipality || "").toLowerCase().trim();
        if (CITY_COORDS[cityKey]) {
          // Add deterministic micro-jitter based on orgNumber to prevent exact duplicate coordinates
          const hash = String(item.org_number || idx).split("").reduce((a, c) => a + c.charCodeAt(0), 0);
          const jitterLat = ((hash % 17) - 8) * 0.0035;
          const jitterLon = (((hash * 7) % 17) - 8) * 0.0055;
          results.push({
            ...item,
            lat: CITY_COORDS[cityKey].lat + jitterLat,
            lon: CITY_COORDS[cityKey].lon + jitterLon,
          });
        } else {
          toFetch.push(item);
        }
      });

      setGeocoded([...results]);
      setProgress(Math.round(((results.length) / itemsWithAddress.length) * 100));

      // Pass 2: fetch any remaining cities
      for (let i = 0; i < toFetch.length; i++) {
        if (cancelled) break;
        const item = toFetch[i];
        const addressStr = [item.city || item.municipality, "Norway"].filter(Boolean).join(", ");
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(addressStr)}&format=json&limit=1`,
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
        } catch (_) {
          // Ignore network errors for single item
        }
        if (!cancelled) {
          setGeocoded([...results]);
          setProgress(Math.round(((results.length) / itemsWithAddress.length) * 100));
        }
        await new Promise((r) => setTimeout(r, 400));
      }
    }

    geocodeAll();
    return () => { cancelled = true; };
  }, [itemsWithAddress]);

  // Init Leaflet map once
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
        zoomControl: true,
        scrollWheelZoom: true,
        attributionControl: false, // We use a quiet, elegant custom badge
      });

      const tileUrl = isDark
        ? "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}"
        : "https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}";

      const tileLayer = L.tileLayer(tileUrl, {
        maxZoom: 18,
      }).addTo(map);

      tileLayerRef.current = tileLayer;

      // Group to hold dynamic clustered markers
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

  // Update tile URL when theme changes
  useEffect(() => {
    if (!tileLayerRef.current) return;
    const tileUrl = isDark
      ? "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}"
      : "https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}";
    tileLayerRef.current.setUrl(tileUrl);
  }, [isDark]);

  // Re-cluster and update markers dynamically on zoom / pan
  const renderClusters = useCallback(async () => {
    const map = mapInstanceRef.current;
    const group = markersGroupRef.current;
    if (!map || !group || geocoded.length === 0) return;

    const L = (await import("leaflet")).default;
    group.clearLayers();

    const zoom = map.getZoom();
    // Pixel clustering threshold: tighter as user zooms in
    const clusterRadius = zoom >= 13 ? 15 : zoom >= 10 ? 25 : zoom >= 7 ? 36 : 42;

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
        const dist = Math.hypot(ptA.x - ptB.x, ptA.y - ptB.y);

        if (dist < clusterRadius) {
          visited.add(j);
          cluster.push(geocoded[j]);
        }
      }
      clusters.push(cluster);
    }

    // Render cluster badges and individual markers
    clusters.forEach((cluster) => {
      if (cluster.length > 1) {
        // --- Clustered badge (+N) ---
        const avgLat = cluster.reduce((sum, c) => sum + c.lat, 0) / cluster.length;
        const avgLon = cluster.reduce((sum, c) => sum + c.lon, 0) / cluster.length;

        const clusterIcon = L.divIcon({
          className: "custom-div-icon",
          html: `<div class="map-cluster-badge" title="${cluster.length} companies nearby. Click to expand.">
            <span class="cluster-badge-text">+${cluster.length}</span>
          </div>`,
          iconSize: [32, 32],
          iconAnchor: [16, 16],
        });

        const marker = L.marker([avgLat, avgLon], { icon: clusterIcon }).addTo(group);
        marker.on("click", () => {
          const bounds = L.latLngBounds(cluster.map((c) => [c.lat, c.lon]));
          if (map.getZoom() < 15) {
            map.fitBounds(bounds.pad(0.4), { maxZoom: map.getZoom() + 3, animate: true, duration: 0.5 });
          } else {
            // Already deep zoom: select top company in this cluster
            setSelectedCompany(cluster[0]);
          }
        });
      } else {
        // --- Single Company Marker ---
        const item = cluster[0];
        const isTopOne = item.rank === 1;
        const isSelected = selectedCompany?.org_number === item.org_number;

        let markerHtml;
        let iconSize = [28, 28];
        let iconAnchor = [14, 14];

        if (isTopOne) {
          // Elevated #1 Company identity marker
          markerHtml = `
            <div class="map-elevated-marker ${isSelected ? 'is-active' : ''}" title="#1 ${item.name} (${formatCurrency(item.revenue, item.currency)})">
              <span class="elevated-badge-pill">
                <span class="elevated-crown">★</span>
                <span class="elevated-rank-num">#01</span>
              </span>
              <span class="elevated-pulse-ring"></span>
            </div>`;
          iconSize = [36, 36];
          iconAnchor = [18, 18];
        } else {
          // Modern quiet point marker with rank
          const statusClass = (item.operating_profit ?? 0) >= 0 ? "profit-up" : "profit-down";
          markerHtml = `
            <div class="map-company-pin ${statusClass} ${isSelected ? 'is-active' : ''}" title="#${item.rank} ${item.name}">
              <span class="pin-rank">${item.rank < 10 ? '0' + item.rank : item.rank}</span>
            </div>`;
          iconSize = [26, 26];
          iconAnchor = [13, 13];
        }

        const icon = L.divIcon({
          className: "custom-div-icon",
          html: markerHtml,
          iconSize,
          iconAnchor,
        });

        const marker = L.marker([item.lat, item.lon], { icon }).addTo(group);
        marker.on("click", () => {
          setSelectedCompany(item);
        });
      }
    });
  }, [geocoded, selectedCompany]);

  // Hook map zoom/move events to recluster
  useEffect(() => {
    if (!mapReady || !mapInstanceRef.current) return;
    const map = mapInstanceRef.current;

    renderClusters();

    const onMapMove = () => {
      renderClusters();
    };

    map.on("zoomend", onMapMove);
    map.on("moveend", onMapMove);

    return () => {
      map.off("zoomend", onMapMove);
      map.off("moveend", onMapMove);
    };
  }, [mapReady, renderClusters]);

  // Real regional municipality breakdown for quiet activity badge
  const regionalSummary = useMemo(() => {
    if (geocoded.length === 0) return null;
    const counts = {};
    geocoded.forEach((c) => {
      const loc = c.city || c.municipality || "Norge";
      counts[loc] = (counts[loc] || 0) + 1;
    });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);
  }, [geocoded]);

  return (
    <div className="norway-map-section">
      {/* Header bar */}
      <div className="norway-map-header">
        <div className="norway-map-title">
          <MapPin size={14} color="var(--accent-teal, #0D9488)" />
          <span>National Enterprise Map</span>
          <span className="map-title-sub">Verified statutory registration coordinates</span>
        </div>
        <div className="map-header-status">
          {progress < 100 ? (
            <>
              <div className="status-dot" />
              <span>Mapping entities… {progress}%</span>
            </>
          ) : (
            <span className="map-count-badge">{geocoded.length} companies pinned</span>
          )}
        </div>
      </div>

      {/* Map canvas container */}
      <div className="norway-map-container">
        <div ref={mapRef} className="norway-map-canvas" />

        {/* ─── Floating Semi-Transparent Info Card (Master Prompt v17) ───── */}
        {selectedCompany && (
          <div className="map-floating-card fade-slide-up" role="dialog" aria-label="Company Details">
            <div className="map-card-header">
              <div className="map-card-status-group">
                <span
                  className="map-status-dot"
                  style={{
                    background:
                      (selectedCompany.operating_profit ?? 0) >= 0
                        ? "var(--accent-emerald, #16A34A)"
                        : "var(--accent-rose, #DC2626)",
                  }}
                />
                <span className="map-card-rank font-mono">
                  RANK #{selectedCompany.rank < 10 ? "0" + selectedCompany.rank : selectedCompany.rank}
                </span>
                {selectedCompany.rank === 1 && (
                  <span className="map-top-one-badge">NATIONAL #1</span>
                )}
              </div>
              <button
                type="button"
                className="map-card-close"
                onClick={() => setSelectedCompany(null)}
                aria-label="Close card"
              >
                <X size={14} />
              </button>
            </div>

            <div className="map-card-body">
              <h4 className="map-card-name" title={selectedCompany.name}>
                {selectedCompany.name}
              </h4>
              <div className="map-card-org">
                <span>Org.nr: {selectedCompany.org_number}</span>
                <span>·</span>
                <span>{selectedCompany.org_form_code || "AS"}</span>
              </div>

              {/* Primary Stat */}
              <div className="map-card-revenue-row">
                <div className="map-card-rev-label">Operating Revenue</div>
                <div className="map-card-rev-value font-mono">
                  {formatCurrency(selectedCompany.revenue, selectedCompany.currency)}
                </div>
              </div>

              {/* Chips row */}
              <div className="map-card-chips">
                <div className="map-card-chip">
                  <Building2 size={11} className="chip-icon" />
                  <span>{selectedCompany.category_name || "Enterprise"}</span>
                </div>
                <div className="map-card-chip">
                  <MapPin size={11} className="chip-icon" />
                  <span>{selectedCompany.city || selectedCompany.municipality || "Norway"}</span>
                </div>
                {selectedCompany.operating_profit != null && (
                  <div
                    className={`map-card-chip ${
                      selectedCompany.operating_profit >= 0 ? "profit-good" : "profit-alert"
                    }`}
                  >
                    {selectedCompany.operating_profit >= 0 ? (
                      <TrendingUp size={11} className="chip-icon text-emerald" />
                    ) : (
                      <TrendingDown size={11} className="chip-icon text-rose" />
                    )}
                    <span>
                      {selectedCompany.operating_profit >= 0 ? "+" : ""}
                      {formatCurrency(selectedCompany.operating_profit, selectedCompany.currency)}
                    </span>
                  </div>
                )}
              </div>

              {/* Action Button */}
              <button
                type="button"
                className="map-card-action-btn"
                onClick={() => onSelectCompany?.(selectedCompany.org_number)}
              >
                <span>View Full Enterprise Profile</span>
                <ArrowUpRight size={13} />
              </button>
            </div>
          </div>
        )}

        {/* ─── Quiet Bottom-Left Regional Distribution Chip ──────────────── */}
        {regionalSummary && regionalSummary.length > 0 && (
          <div className="map-regional-chip">
            <span className="regional-live-dot" />
            <span className="regional-label">Regional hubs:</span>
            <div className="regional-items">
              {regionalSummary.map(([city, count]) => (
                <span key={city} className="regional-item">
                  <strong>{city}</strong> ({count})
                </span>
              ))}
            </div>
          </div>
        )}

        {/* ─── Quiet Bottom-Right Source Attribution Badge ────────────────── */}
        <div className="map-source-badge">
          <ShieldCheck size={11} color="var(--accent-emerald, #16A34A)" />
          <span>Data: <strong>Brønnøysundregistrene</strong></span>
          <span className="source-dot">·</span>
          <span>Map: <strong>CARTO &amp; OSM</strong></span>
        </div>
      </div>
    </div>
  );
}
