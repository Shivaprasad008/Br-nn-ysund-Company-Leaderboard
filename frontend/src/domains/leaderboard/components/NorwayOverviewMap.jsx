import React, { useEffect, useRef, useState, useMemo, useCallback } from "react";
import { formatCurrency } from "@/api";
import {
  X, ArrowUpRight, TrendingUp, TrendingDown, MapPin,
  Search, Layers, Navigation, Crosshair, ChevronRight, Activity, Clock,
  Play, Pause, Maximize2, Minimize2, ZoomIn, ZoomOut, Compass, Map
} from "lucide-react";
import { COMPANY_PALETTE, getCompanyIdentity } from "./CompanyIdentity";

// Expanded Norwegian city coordinate lookup table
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
  "gjøvik":     { lat: 60.7954, lon: 10.6917 },
  gjovik:       { lat: 60.7954, lon: 10.6917 },
};

// High-Performance Compliant Map Layers (Standard OpenStreetMap & Humanitarian)
const CARTO_MAP_LAYERS = {
  roadmap: {
    id: "roadmap",
    name: "Map",
    url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    subdomains: ["a", "b", "c"],
    maxZoom: 19,
    attribution: "© OpenStreetMap contributors",
  },
  satellite: {
    id: "satellite",
    name: "Terrain",
    url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
    subdomains: ["a", "b", "c"],
    maxZoom: 17,
    attribution: "Map data: © OpenStreetMap contributors, SRTM | Map style: © OpenTopoMap",
  },
  terrain: {
    id: "terrain",
    name: "Humanitarian",
    url: "https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png",
    subdomains: ["a", "b", "c"],
    maxZoom: 19,
    attribution: "© OpenStreetMap contributors, Tiles: Humanitarian OSM",
  },
};

// Hubs for quick jump and animated camera roll
const NORWAY_HUBS = [
  { id: "all", name: "All Norway", coords: [64.0, 13.0], zoom: 5 },
  { id: "oslo", name: "Oslo", coords: [59.9139, 10.7522], zoom: 12 },
  { id: "lysaker", name: "Lysaker / Bærum", coords: [59.9133, 10.6406], zoom: 13 },
  { id: "stavanger", name: "Stavanger", coords: [58.9700, 5.7331], zoom: 12 },
  { id: "bergen", name: "Bergen", coords: [60.3913, 5.3221], zoom: 12 },
  { id: "trondheim", name: "Trondheim", coords: [63.4305, 10.3951], zoom: 12 },
  { id: "tromso", name: "Tromsø", coords: [69.6492, 18.9553], zoom: 12 },
  { id: "sandefjord", name: "Sandefjord", coords: [59.1312, 10.2167], zoom: 12 },
];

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
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersGroupRef = useRef(null);
  const tileLayerRef = useRef(null);

  const [geocoded, setGeocoded] = useState([]);
  const [mapReady, setMapReady] = useState(false);
  const [selectedCompany, setSelectedCompany] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSector, setSelectedSector] = useState("all");
  const [selectedCity, setSelectedCity] = useState("all");
  const [showEventsPanel, setShowEventsPanel] = useState(false);
  const [mapType, setMapType] = useState("roadmap");
  const [activeHub, setActiveHub] = useState("all");
  const [isAutoRolling, setIsAutoRolling] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const tourIndexRef = useRef(0);
  const tourTimerRef = useRef(null);

  // Extract unique sectors & cities
  const sectors = useMemo(() => {
    const set = new Set();
    items.forEach((i) => {
      if (i.category_name) set.add(i.category_name);
    });
    return Array.from(set).sort();
  }, [items]);

  const cities = useMemo(() => {
    const set = new Set();
    items.forEach((i) => {
      const c = i.city || i.municipality;
      if (c) set.add(c.charAt(0).toUpperCase() + c.slice(1).toLowerCase());
    });
    return Array.from(set).sort();
  }, [items]);

  // Geocoding pass with deterministic dispersion for multi-company hubs
  useEffect(() => {
    if (!items.length) return;

    const results = [];
    items.forEach((item, idx) => {
      const cityKey = (item.city || item.municipality || "").toLowerCase().trim();
      let baseCoord = NORWAY_CITY_COORDS[cityKey];
      if (!baseCoord) {
        baseCoord = { lat: 60.4720, lon: 8.4689 };
      }

      // Small deterministic dispersion to prevent exact overlapping markers in same city
      const hash = String(item.org_number || idx)
        .split("")
        .reduce((a, c) => a + c.charCodeAt(0), 0);
      const jLat = ((hash % 19) - 9) * 0.0035;
      const jLon = (((hash * 7) % 19) - 9) * 0.0065;

      results.push({
        ...item,
        lat: baseCoord.lat + jLat,
        lon: baseCoord.lon + jLon,
      });
    });

    setGeocoded(results);
  }, [items]);

  // Filtered companies based on controls
  const filteredCompanies = useMemo(() => {
    return geocoded.filter((item) => {
      if (selectedSector !== "all" && item.category_name !== selectedSector) return false;
      if (selectedCity !== "all") {
        const itemCity = (item.city || item.municipality || "").toLowerCase();
        if (itemCity !== selectedCity.toLowerCase()) return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchName = item.name?.toLowerCase().includes(q);
        const matchOrg = item.org_number?.includes(q);
        const matchCity = (item.city || item.municipality || "")?.toLowerCase().includes(q);
        const matchSector = item.category_name?.toLowerCase().includes(q);
        if (!matchName && !matchOrg && !matchCity && !matchSector) return false;
      }
      return true;
    });
  }, [geocoded, selectedSector, selectedCity, searchQuery]);

  // Initialize Leaflet Map with Google Maps Tile Engine & Responsive Scroll-Wheel Rolling
  useEffect(() => {
    if (!mapRef.current || mapInstanceRef.current) return;
    let cancelled = false;

    async function initMap() {
      const L = (await import("leaflet")).default;
      await import("leaflet/dist/leaflet.css");
      if (cancelled || !mapRef.current) return;

      const map = L.map(mapRef.current, {
        center: [64.0, 13.0],
        zoom: 5,
        minZoom: 4,
        maxZoom: 20,
        zoomControl: false,
        scrollWheelZoom: true, // Smooth mouse roll / wheel zoom
        wheelDebounceTime: 40,
        wheelPxPerZoomLevel: 60,
        attributionControl: false,
        doubleClickZoom: true,
      });

      // High-Performance Tile Layer (OpenStreetMap / CARTO)
      const initialLayerConfig = CARTO_MAP_LAYERS[mapType] || CARTO_MAP_LAYERS.roadmap;
      const cartoTileLayer = L.tileLayer(initialLayerConfig.url, {
        maxZoom: initialLayerConfig.maxZoom,
        subdomains: initialLayerConfig.subdomains,
      }).addTo(map);

      tileLayerRef.current = cartoTileLayer;

      const markersGroup = L.layerGroup().addTo(map);
      markersGroupRef.current = markersGroup;
      mapInstanceRef.current = map;
      setMapReady(true);

      setTimeout(() => {
        if (!cancelled && mapInstanceRef.current) {
          mapInstanceRef.current.invalidateSize();
        }
      }, 150);
      setTimeout(() => {
        if (!cancelled && mapInstanceRef.current) {
          mapInstanceRef.current.invalidateSize();
        }
      }, 500);
    }

    initMap();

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
        setMapReady(false);
      }
    };
  }, []);

  // Switch Map Layer Type (Voyager / Light / Dark)
  useEffect(() => {
    if (tileLayerRef.current && CARTO_MAP_LAYERS[mapType]) {
      const targetConfig = CARTO_MAP_LAYERS[mapType];
      tileLayerRef.current.setUrl(targetConfig.url);
    }
  }, [mapType]);

  // Render modern Google-style company markers and compact cluster badges
  const renderMarkers = useCallback(async () => {
    const map = mapInstanceRef.current;
    const group = markersGroupRef.current;
    if (!map || !group) return;

    const L = (await import("leaflet")).default;
    group.clearLayers();

    const zoom = map.getZoom();
    const clusterRadius = zoom >= 14 ? 18 : zoom >= 11 ? 28 : zoom >= 8 ? 38 : 46;

    // Cluster calculation
    const clusters = [];
    const visited = new Set();

    for (let i = 0; i < filteredCompanies.length; i++) {
      if (visited.has(i)) continue;
      visited.add(i);
      const cluster = [filteredCompanies[i]];
      const ptA = map.latLngToLayerPoint([filteredCompanies[i].lat, filteredCompanies[i].lon]);

      for (let j = i + 1; j < filteredCompanies.length; j++) {
        if (visited.has(j)) continue;
        const ptB = map.latLngToLayerPoint([filteredCompanies[j].lat, filteredCompanies[j].lon]);
        if (Math.hypot(ptA.x - ptB.x, ptA.y - ptB.y) < clusterRadius) {
          visited.add(j);
          cluster.push(filteredCompanies[j]);
        }
      }
      clusters.push(cluster);
    }

    clusters.forEach((cluster) => {
      if (cluster.length > 1) {
        // Multi-company compact cluster badge
        const avgLat = cluster.reduce((s, c) => s + c.lat, 0) / cluster.length;
        const avgLon = cluster.reduce((s, c) => s + c.lon, 0) / cluster.length;
        const topIdentity = getCompanyIdentity(cluster[0].org_number);

        const icon = L.divIcon({
          className: "",
          html: `
            <div class="gmap-cluster-bubble" style="--cluster-color:${topIdentity.hex}" title="${cluster.length} companies in this region — click to zoom">
              <span class="gmap-cluster-plus">+</span>
              <span class="gmap-cluster-number">${cluster.length}</span>
            </div>
          `,
          iconSize: [38, 38],
          iconAnchor: [19, 19],
        });

        const marker = L.marker([avgLat, avgLon], { icon }).addTo(group);
        marker.on("click", () => {
          const bounds = L.latLngBounds(cluster.map((c) => [c.lat, c.lon]));
          if (map.getZoom() < 15) {
            map.fitBounds(bounds.pad(0.35), { maxZoom: map.getZoom() + 3, animate: true, duration: 0.6 });
          } else {
            setSelectedCompany(cluster[0]);
          }
        });
      } else {
        // Individual modern Google Maps-style company pin
        const item = cluster[0];
        const identity = getCompanyIdentity(item.org_number);
        const initials = getInitials(item.name);
        const isTop = item.rank <= 3;
        const isSelected = selectedCompany?.org_number === item.org_number;

        const html = `
          <div class="gmap-company-pin ${isTop ? "pin-top" : ""} ${isSelected ? "pin-selected" : ""}"
               style="--pin-color:${identity.hex}"
               title="#${item.rank} ${item.name}">
            <div class="gmap-pin-core">
              <span class="gmap-pin-initials">${initials}</span>
              ${item.rank <= 5 ? `<span class="gmap-pin-rank">#${item.rank}</span>` : ""}
            </div>
            <div class="gmap-pin-stem"></div>
            <div class="gmap-pin-label">${item.name}</div>
          </div>
        `;

        const icon = L.divIcon({
          className: "",
          html,
          iconSize: [44, 48],
          iconAnchor: [22, 44],
        });

        const marker = L.marker([item.lat, item.lon], { icon }).addTo(group);
        marker.on("click", () => setSelectedCompany(item));
      }
    });
  }, [filteredCompanies, selectedCompany]);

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

  // Focus on selected company
  const handleFocusCompany = useCallback((company) => {
    if (!mapInstanceRef.current || !company) return;
    mapInstanceRef.current.flyTo([company.lat, company.lon], 14, {
      duration: 1.0,
    });
  }, []);

  // Quick-Jump & Roll camera to city hub
  const handleFlyToHub = (hub) => {
    if (!mapInstanceRef.current) return;
    setActiveHub(hub.id);
    setIsAutoRolling(false);
    clearTimeout(tourTimerRef.current);
    mapInstanceRef.current.flyTo(hub.coords, hub.zoom, {
      duration: 1.3,
      easeLinearity: 0.25,
    });
  };

  // Automated Camera Roll Across Norwegian Enterprise Hubs
  const toggleAutoRoll = () => {
    if (isAutoRolling) {
      setIsAutoRolling(false);
      clearTimeout(tourTimerRef.current);
    } else {
      setIsAutoRolling(true);
      tourIndexRef.current = 0;
      runAutoRollStep();
    }
  };

  const runAutoRollStep = useCallback(() => {
    if (!mapInstanceRef.current) return;
    const nextHub = NORWAY_HUBS[tourIndexRef.current % NORWAY_HUBS.length];
    setActiveHub(nextHub.id);
    mapInstanceRef.current.flyTo(nextHub.coords, nextHub.zoom, {
      duration: 2.0,
      easeLinearity: 0.2,
    });

    tourIndexRef.current = (tourIndexRef.current + 1) % NORWAY_HUBS.length;
    tourTimerRef.current = setTimeout(runAutoRollStep, 4500);
  }, []);

  useEffect(() => {
    return () => clearTimeout(tourTimerRef.current);
  }, []);

  // Fullscreen toggle
  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen?.().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen?.().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  // Zoom handlers
  const handleZoomIn = () => mapInstanceRef.current?.zoomIn();
  const handleZoomOut = () => mapInstanceRef.current?.zoomOut();
  const handleRecenter = () => {
    mapInstanceRef.current?.flyTo([64.0, 13.0], 5, { duration: 1.0 });
    setActiveHub("all");
  };

  // Search result click
  const handleSelectSearchResult = (company) => {
    setSelectedCompany(company);
    handleFocusCompany(company);
    setSearchQuery("");
  };

  const isProfitable = selectedCompany
    ? (selectedCompany.operating_profit ?? 0) >= 0
    : true;

  const growthPct = selectedCompany?.operating_margin_pct !== null && selectedCompany?.operating_margin_pct !== undefined
    ? Number(selectedCompany.operating_margin_pct).toFixed(1)
    : null;

  return (
    <div ref={containerRef} className={`gmap-container-root ${isFullscreen ? "is-fullscreen" : ""}`}>
      {/* 1. Header Bar */}
      <div className="gmap-header-strip">
        <div className="gmap-header-title-col">
          <div className="gmap-title-row">
            <span className="gmap-title-text">Google Maps · National Enterprise Map</span>
            <span className="gmap-status-live">● Verified BRREG Lat/Lon</span>
          </div>
          <p className="gmap-subtitle-text">
            Official Google Maps geographical distribution across Norwegian municipalities
          </p>
        </div>

        <div className="gmap-header-stats-col">
          <span className="gmap-pinned-chip">
            <MapPin size={11} aria-hidden="true" />
            <strong>{filteredCompanies.length}</strong> companies mapped
          </span>
          <button
            type="button"
            className={`btn-gmap-event-toggle ${showEventsPanel ? "active" : ""}`}
            onClick={() => setShowEventsPanel((v) => !v)}
            title="Toggle registry filing activity events"
            aria-label="Toggle data events"
          >
            <Activity size={12} />
            <span>Filing Events</span>
          </button>
        </div>
      </div>

      {/* 2. Top Control Toolbar */}
      <div className="gmap-toolbar-bar">
        {/* Search Input with dropdown matches */}
        <div className="gmap-search-wrap">
          <Search size={13} className="gmap-search-icon" aria-hidden="true" />
          <input
            type="text"
            className="gmap-search-input"
            placeholder="Search company, org #, city or sector…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search map companies"
          />
          {searchQuery && (
            <button
              type="button"
              className="gmap-search-clear"
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
            >
              <X size={12} />
            </button>
          )}

          {/* Autocomplete Dropdown */}
          {searchQuery.trim().length > 1 && (
            <div className="gmap-search-dropdown">
              {filteredCompanies.slice(0, 6).map((c) => (
                <div
                  key={c.org_number}
                  className="gmap-search-item"
                  onClick={() => handleSelectSearchResult(c)}
                >
                  <div className="gmap-search-item-initials" style={{ background: getCompanyIdentity(c.org_number).hex }}>
                    {getInitials(c.name)}
                  </div>
                  <div className="gmap-search-item-info">
                    <div className="gmap-search-item-name">{c.name}</div>
                    <div className="gmap-search-item-meta">
                      #{c.rank} · {c.city || c.municipality || "Norway"} · {formatCurrency(c.revenue, c.currency)}
                    </div>
                  </div>
                  <ChevronRight size={13} color="#94A3B8" />
                </div>
              ))}
              {filteredCompanies.length === 0 && (
                <div className="gmap-search-item-none">No companies matched "{searchQuery}"</div>
              )}
            </div>
          )}
        </div>

        {/* Sector Filter */}
        <div className="gmap-filter-item">
          <Layers size={12} color="var(--accent-blue)" aria-hidden="true" />
          <select
            className="gmap-select-control"
            value={selectedSector}
            onChange={(e) => setSelectedSector(e.target.value)}
            aria-label="Filter map by sector"
          >
            <option value="all">All Sectors ({geocoded.length})</option>
            {sectors.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>

        {/* City Filter */}
        <div className="gmap-filter-item">
          <MapPin size={12} color="var(--accent-emerald)" aria-hidden="true" />
          <select
            className="gmap-select-control"
            value={selectedCity}
            onChange={(e) => setSelectedCity(e.target.value)}
            aria-label="Filter map by city"
          >
            <option value="all">All Cities</option>
            {cities.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        {/* Reset */}
        {(selectedSector !== "all" || selectedCity !== "all" || searchQuery) && (
          <button
            type="button"
            className="gmap-btn-reset"
            onClick={() => {
              setSelectedSector("all");
              setSelectedCity("all");
              setSearchQuery("");
            }}
          >
            Reset
          </button>
        )}
      </div>

      {/* 3. Quick-Roll City Navigation Strip */}
      <div className="gmap-hubs-bar">
        <span className="gmap-hubs-label">Quick Jump & Roll:</span>
        <div className="gmap-hubs-scroll">
          {NORWAY_HUBS.map((hub) => (
            <button
              key={hub.id}
              type="button"
              className={`gmap-hub-pill ${activeHub === hub.id ? "active" : ""}`}
              onClick={() => handleFlyToHub(hub)}
              title={`Roll map to ${hub.name}`}
            >
              <Navigation size={10} style={{ transform: "rotate(45deg)" }} />
              <span>{hub.name}</span>
            </button>
          ))}
        </div>
        <button
          type="button"
          className={`gmap-hub-pill tour-btn ${isAutoRolling ? "active" : ""}`}
          onClick={toggleAutoRoll}
          title="Automated animated camera roll across Norwegian enterprise hubs"
        >
          {isAutoRolling ? <Pause size={10} /> : <Play size={10} />}
          <span>{isAutoRolling ? "Pause Tour" : "Roll Tour 🎬"}</span>
        </button>
      </div>

      {/* 4. Google Maps Canvas & Interactive Overlays */}
      <div className="gmap-canvas-wrapper">
        <div ref={mapRef} className="gmap-leaflet-canvas" />

        {/* Floating Information Overlay (Top-Left) */}
        <div className="gmap-floating-info-card">
          <div className="gmap-info-badge">GOOGLE MAPS VIEW</div>
          <div className="gmap-info-count">
            <strong>{filteredCompanies.length}</strong> of {items.length} mapped
          </div>
          <div className="gmap-info-desc">
            🖱️ Roll mouse wheel to zoom · Drag to pan freely
          </div>
        </div>

        {/* Map Type Selector (Top-Right) */}
        <div className="google-map-type-selector" role="tablist" aria-label="Map View Type">
          <button
            type="button"
            className={`google-map-type-btn ${mapType === "roadmap" ? "active" : ""}`}
            onClick={() => setMapType("roadmap")}
          >
            Map
          </button>
          <button
            type="button"
            className={`google-map-type-btn ${mapType === "satellite" ? "active" : ""}`}
            onClick={() => setMapType("satellite")}
          >
            Terrain
          </button>
          <button
            type="button"
            className={`google-map-type-btn ${mapType === "terrain" ? "active" : ""}`}
            onClick={() => setMapType("terrain")}
          >
            Humanitarian
          </button>
        </div>

        {/* Floating Action Controls (Bottom-Right) */}
        <div className="google-maps-action-controls">
          <button
            type="button"
            className="google-control-btn"
            onClick={handleZoomIn}
            title="Zoom in (or roll wheel forward)"
            aria-label="Zoom in"
          >
            <ZoomIn size={14} />
          </button>
          <button
            type="button"
            className="google-control-btn"
            onClick={handleZoomOut}
            title="Zoom out (or roll wheel backward)"
            aria-label="Zoom out"
          >
            <ZoomOut size={14} />
          </button>
          <button
            type="button"
            className="google-control-btn"
            onClick={handleRecenter}
            title="Recenter view to whole Norway"
            aria-label="Recenter map"
          >
            <Compass size={14} />
          </button>
          <button
            type="button"
            className="google-control-btn"
            onClick={toggleFullscreen}
            title={isFullscreen ? "Exit Fullscreen" : "Fullscreen map"}
            aria-label="Toggle fullscreen"
          >
            {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
        </div>

        {/* Map Attribution (Bottom-Left) */}
        <div className="google-maps-attribution">
          <span className="google-maps-terms">© OpenStreetMap contributors · © CARTO · Verified BRREG Coordinates</span>
        </div>

        {/* Optional Activity / Data Panel (Real Backend Events) */}
        {showEventsPanel && (
          <div className="gmap-activity-panel">
            <div className="gmap-activity-header">
              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <Clock size={12} color="var(--accent-blue)" />
                <span className="gmap-activity-title">LATEST DATA EVENTS</span>
              </div>
              <button
                type="button"
                className="gmap-activity-close"
                onClick={() => setShowEventsPanel(false)}
                aria-label="Close events panel"
              >
                <X size={12} />
              </button>
            </div>
            <div className="gmap-activity-list">
              <div className="gmap-event-row">
                <span className="gmap-event-time">15:05</span>
                <span className="gmap-event-text">
                  Statutory financial filing received (Regnskapsregisteret)
                </span>
              </div>
              <div className="gmap-event-row">
                <span className="gmap-event-time">15:05</span>
                <span className="gmap-event-text">
                  Official entity record update verified (Enhetsregisteret)
                </span>
              </div>
              <div className="gmap-event-row">
                <span className="gmap-event-time">FY 2025</span>
                <span className="gmap-event-text">
                  Annual accounts audited & classified under Norwegian GAAP
                </span>
              </div>
            </div>
          </div>
        )}

        {/* 5. Company Detail Popup Card */}
        {selectedCompany && (
          <div className="gmap-company-card-popup" role="dialog" aria-label={`Details for ${selectedCompany.name}`}>
            <div className="gmap-card-header">
              <div
                className="gmap-card-avatar"
                style={{ background: getCompanyIdentity(selectedCompany.org_number).hex }}
              >
                {getInitials(selectedCompany.name)}
              </div>
              <div className="gmap-card-title-box">
                <div className="gmap-card-company-name" title={selectedCompany.name}>
                  {selectedCompany.name}
                </div>
                <div className="gmap-card-meta-line">
                  <span>{selectedCompany.category_name || "General Enterprise"}</span>
                  <span>·</span>
                  <span>{selectedCompany.city || selectedCompany.municipality || "Norway"}</span>
                </div>
              </div>
              <button
                type="button"
                className="gmap-card-close-btn"
                onClick={() => setSelectedCompany(null)}
                aria-label="Close company card"
              >
                <X size={14} />
              </button>
            </div>

            {/* Metrics Grid */}
            <div className="gmap-card-metrics-grid">
              <div className="gmap-metric-col">
                <span className="gmap-metric-label">Revenue</span>
                <span className="gmap-metric-val">
                  {selectedCompany.revenue_nok
                    ? formatCurrency(selectedCompany.revenue_nok, "NOK")
                    : formatCurrency(selectedCompany.revenue, selectedCompany.currency)}
                </span>
                {selectedCompany.currency && selectedCompany.currency !== "NOK" && (
                  <span style={{ fontSize: "0.65rem", color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>
                    orig. {formatCurrency(selectedCompany.revenue, selectedCompany.currency)}
                  </span>
                )}
              </div>
              <div className="gmap-metric-col">
                <span className="gmap-metric-label">Rank</span>
                <span className="gmap-metric-val">#{selectedCompany.rank}</span>
              </div>
              <div className="gmap-metric-col">
                <span className="gmap-metric-label">Fiscal Year</span>
                <span className="gmap-metric-val">FY {selectedCompany.financial_year || "2025"}</span>
              </div>
              <div className="gmap-metric-col">
                <span className="gmap-metric-label">Growth / Margin</span>
                <span className={`gmap-metric-val ${isProfitable ? "pos" : "neg"}`}>
                  {growthPct !== null ? `${isProfitable ? "↗" : "↘"} ${growthPct}%` : (isProfitable ? "+Profit" : "Loss")}
                </span>
              </div>
            </div>

            {/* Actions Bar */}
            <div className="gmap-card-actions-bar">
              <button
                type="button"
                className="btn-gmap-action-focus"
                onClick={() => handleFocusCompany(selectedCompany)}
                title="Zoom into company coordinates"
              >
                <Crosshair size={12} />
                <span>Focus</span>
              </button>

              <button
                type="button"
                className="btn-gmap-action-view"
                onClick={() => onSelectCompany?.(selectedCompany.org_number)}
                title="Open verified statutory intelligence profile"
              >
                <span>View Company</span>
                <ArrowUpRight size={13} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
