import React from "react";
import {
  Layers,
  Calendar,
  MapPin,
  DollarSign,
  X,
  Clock,
  ShieldCheck,
  Globe,
  Flame,
  Laptop,
  HardHat,
  Briefcase,
  Megaphone,
  ShoppingBag,
  Building,
  RotateCcw,
  Compass,
  Check,
  Search
} from "lucide-react";

export const CATEGORY_ITEMS = [
  { id: "all", label: "All Companies", icon: Globe },
  { id: "energy-resources", label: "Energy & Industrial", icon: Flame, match: ["energy-resources", "industry-manufacturing"] },
  { id: "tech-software", label: "Software & IT", icon: Laptop, match: ["tech-software"] },
  { id: "construction", label: "Construction", icon: HardHat, match: ["construction"] },
  { id: "consulting-services", label: "Consulting", icon: Briefcase, match: ["consulting-services"] },
  { id: "marketing-agencies", label: "Marketing", icon: Megaphone, match: ["marketing-agencies"] },
  { id: "retail-consumer", label: "Retail & E-commerce", icon: ShoppingBag, match: ["retail-consumer"] },
  { id: "real-estate", label: "Real Estate", icon: Building, match: ["real-estate"] },
  { id: "banking-finance", label: "Banking & Finance", icon: DollarSign, match: ["banking-finance"] },
  { id: "maritime-shipping", label: "Maritime & Shipping", icon: Compass, match: ["maritime-shipping", "seafood-aquaculture"] },
];

export default function LeaderboardFilters({
  searchQuery = "",
  onSearchChange,
  selectedCategory = "all",
  onCategoryChange,
  categories = [],
  selectedYear = "",
  onYearChange,
  years = [],
  selectedMunicipality = "all",
  onMunicipalityChange,
  municipalities = [],
  selectedCurrency = "all",
  onCurrencyChange,
  rankingView = "latest_available",
  onRankingViewChange,
  accountScope = "entity",
  onAccountScopeChange,
  onReset,
  hasActiveFilters,
  totalCount = 0,
}) {
  // Helper to compute category counts
  const getCategoryCount = (item) => {
    if (item.id === "all") return totalCount || null;
    if (!categories || categories.length === 0) return null;
    if (item.match) {
      const sum = categories
        .filter((c) => item.match.includes(c.id))
        .reduce((acc, c) => acc + (c.company_count || 0), 0);
      return sum > 0 ? sum : null;
    }
    const match = categories.find((c) => c.id === item.id);
    return match?.company_count || null;
  };

  const isCategoryActive = (item) => {
    if (item.id === "all") {
      return !selectedCategory || selectedCategory === "all";
    }
    if (item.match) {
      return selectedCategory === item.id || item.match.includes(selectedCategory);
    }
    return selectedCategory === item.id;
  };

  const handleCategoryClick = (item) => {
    if (item.id === "all") {
      onCategoryChange("all");
    } else if (item.match && !item.match.includes(selectedCategory)) {
      onCategoryChange(item.match[0]);
    } else {
      onCategoryChange(item.id);
    }
  };

  return (
    <div className="unified-ranking-controls-container" aria-label="Ranking toolbar and advanced filters">
      {/* ── SECTION D — FIRST ROW: RANKING MODE, SEARCH & DATA STATUS ── */}
      <div className="ranking-toolbar-top-row">
        {/* Left: Ranking Mode Segments + Data Status */}
        <div className="ranking-modes-group" role="radiogroup" aria-label="Ranking mode">
          <button
            type="button"
            className={`ranking-mode-pill-btn ${rankingView === "latest_available" ? "active" : ""}`}
            onClick={() => onRankingViewChange && onRankingViewChange("latest_available")}
            role="radio"
            aria-checked={rankingView === "latest_available"}
            title="Latest available qualifying statutory annual accounts per enterprise"
          >
            <span>Latest Available</span>
          </button>

          <button
            type="button"
            className={`ranking-mode-pill-btn ${rankingView === "common_year" ? "active" : ""}`}
            onClick={() => {
              if (!selectedYear && years.length > 0) {
                onYearChange(String(years[0]));
              }
              onRankingViewChange && onRankingViewChange("common_year");
            }}
            role="radio"
            aria-checked={rankingView === "common_year"}
            title="Compare companies with filings in a common reporting year"
          >
            <span>Common Financial Year</span>
          </button>

          {/* Restrained Registry Status Indicator */}
          <div className="ranking-registry-status" title="Official statutory accounting data on file with Regnskapsregisteret">
            <ShieldCheck size={11} className="registry-status-icon" aria-hidden="true" />
            <span className="registry-status-text">BRREG Verified</span>
          </div>
        </div>

        {/* Center: Search Box */}
        <div className="ranking-toolbar-search-box">
          <Search size={13} className="ranking-toolbar-search-icon" aria-hidden="true" />
          <input
            type="text"
            className="ranking-toolbar-search-input"
            placeholder="Search company or org number (e.g. Equinor, 923609016)..."
            value={searchQuery}
            onChange={(e) => onSearchChange && onSearchChange(e.target.value)}
            aria-label="Search company or organization number"
          />
          {searchQuery && (
            <button
              type="button"
              className="ranking-toolbar-search-clear"
              onClick={() => onSearchChange && onSearchChange("")}
              title="Clear search"
              aria-label="Clear search"
            >
              <X size={11} />
            </button>
          )}
        </div>

        {/* Right: Result Count & Optional Reset */}
        <div className="ranking-toolbar-right-meta">
          <span className="ranking-results-count-text">
            <strong>{totalCount || 0}</strong> enterprises verified
          </span>

          {hasActiveFilters && (
            <button
              type="button"
              className="ranking-reset-filters-btn"
              onClick={onReset}
              title="Reset all filters to defaults"
              aria-label="Reset filters"
            >
              <RotateCcw size={10} aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* ── SECTION D — SECOND ROW: INDUSTRY CATEGORY PILLS ── */}
      <div className="ranking-categories-bar" role="tablist" aria-label="Industry category filter">
        {CATEGORY_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isCategoryActive(item);
          const count = getCategoryCount(item);

          return (
            <button
              key={item.id}
              type="button"
              className={`category-pill-btn ${active ? "active" : ""}`}
              onClick={() => handleCategoryClick(item)}
              role="tab"
              aria-selected={active}
              title={`Filter by ${item.label}`}
            >
              <Icon size={10} className="category-pill-icon" aria-hidden="true" />
              <span className="category-pill-label">{item.label}</span>
              {count && <span className="category-pill-count">{count}</span>}
            </button>
          );
        })}
      </div>

      {/* ── SECTION E — ADVANCED FILTERS ROW ── */}
      <div className="ranking-advanced-filters-row" role="group" aria-label="Granular financial filters">
        {/* 1. Sector Dropdown */}
        <div className="advanced-filter-item">
          <Layers size={10} className="filter-icon" aria-hidden="true" />
          <span className="filter-item-label">Sector:</span>
          <select
            className="filter-select-input"
            value={selectedCategory}
            onChange={(e) => onCategoryChange(e.target.value)}
            aria-label="Filter by Sector"
          >
            <option value="all">All Sectors ({totalCount || "—"})</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name} ({cat.company_count})
              </option>
            ))}
          </select>
        </div>

        {/* 2. Financial Year Dropdown */}
        <div className="advanced-filter-item">
          <Calendar size={10} className="filter-icon" aria-hidden="true" />
          <span className="filter-item-label">Year:</span>
          <select
            className="filter-select-input"
            value={selectedYear}
            onChange={(e) => onYearChange(e.target.value)}
            aria-label="Filter by Financial Year"
          >
            <option value="">Latest Available</option>
            {years.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>

        {/* 3. City / Municipality Dropdown */}
        <div className="advanced-filter-item">
          <MapPin size={10} className="filter-icon" aria-hidden="true" />
          <span className="filter-item-label">City:</span>
          <select
            className="filter-select-input"
            value={selectedMunicipality}
            onChange={(e) => onMunicipalityChange(e.target.value)}
            aria-label="Filter by Municipality"
          >
            <option value="all">All Cities</option>
            {municipalities.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </div>

        {/* 4. Ranking Scope Dropdown (Entity vs Group) */}
        {onAccountScopeChange && (
          <div className="advanced-filter-item">
            <span className="filter-item-label">Scope:</span>
            <select
              className="filter-select-input"
              value={accountScope}
              onChange={(e) => onAccountScopeChange(e.target.value)}
              aria-label="Account scope: Legal entity or Consolidated Group"
              title="Legal Entity (SELSKAP) shows individual accounts. Consolidated Group (KONSERN) shows group accounts."
            >
              <option value="entity">Legal Entity (SELSKAP)</option>
              <option value="group">Consolidated Group (KONSERN)</option>
            </select>
          </div>
        )}

        {/* 5. Currency Dropdown */}
        <div className="advanced-filter-item">
          <DollarSign size={10} className="filter-icon" aria-hidden="true" />
          <span className="filter-item-label">Currency:</span>
          <select
            className="filter-select-input"
            value={selectedCurrency}
            onChange={(e) => onCurrencyChange(e.target.value)}
            aria-label="Currency normalization"
            title="Canonical rankings are normalized to NOK"
          >
            <option value="all">NOK Normalized (Default)</option>
            <option value="NOK">NOK Only</option>
            <option value="USD">USD Reported</option>
          </select>
        </div>

        {/* Active Filter Chips */}
        {rankingView === "common_year" && (
          <span className="active-filter-indicator-chip" title="Ranking Mode: Common Year">
            <Clock size={9} aria-hidden="true" /> Common Year
          </span>
        )}
        {accountScope === "group" && (
          <span className="active-filter-indicator-chip" title="Scope: Consolidated Group Accounts">
            Group (KONSERN)
          </span>
        )}
      </div>
    </div>
  );
}
