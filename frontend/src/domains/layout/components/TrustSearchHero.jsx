import React, { useState, useEffect, useRef } from "react";
import { Search, ArrowRight, Building, MapPin, Layers, CheckCircle, ShieldCheck } from "lucide-react";
import { searchCompanies, formatCurrency } from "@/api";

export default function TrustSearchHero({
  onSelectCompany,
  onSelectCategory,
  selectedCategory = "all",
  categories = []
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const searchBoxRef = useRef(null);

  // Quick sectors for pill tags below search
  const quickSectors = [
    { id: "all", label: "All Sectors" },
    { id: "energy-resources", label: "Energy & Oil" },
    { id: "seafood-aquaculture", label: "Seafood & Marine" },
    { id: "maritime-shipping", label: "Maritime & Shipping" },
    { id: "tech-software", label: "Tech & Software" },
    { id: "banking-finance", label: "Banking & Finance" },
    { id: "retail-consumer", label: "Retail & Trade" },
  ];

  // Debounced search
  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      setShowDropdown(false);
      return;
    }

    const timer = setTimeout(() => {
      setIsSearching(true);
      searchCompanies(query)
        .then((res) => {
          setResults(res || []);
          setShowDropdown(true);
          setIsSearching(false);
        })
        .catch(() => setIsSearching(false));
    }, 180);

    return () => clearTimeout(timer);
  }, [query]);

  // Click outside to close dropdown
  useEffect(() => {
    function handleClickOutside(e) {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelect = (orgNumber) => {
    setShowDropdown(false);
    setQuery("");
    onSelectCompany(orgNumber);
  };

  const handleCategoryClick = (catId) => {
    if (onSelectCategory) {
      onSelectCategory(catId);
    }
    const el = document.getElementById("leaderboard");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const getInitials = (name) => {
    if (!name) return "NO";
    const parts = name.split(" ").filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  return (
    <section className="trust-hero-section" aria-label="Official Norway Intelligence Hero">
      <div className="trust-hero-container">
        {/* Verification Grounding Pill */}
        <div className="trust-hero-badge">
          <span className="live-pulse" />
          <ShieldCheck size={11} className="text-accent-blue" aria-hidden="true" />
          <span>Verified Brønnøysundregistrene Statutory Feeds</span>
        </div>

        {/* Headline */}
        <h1 className="trust-hero-title">
          Discover Norway's Leading Companies
        </h1>

        {/* Subtitle */}
        <p className="trust-hero-subtitle">
          Explore verified company information, official financial filings, and transparent revenue rankings from Brønnøysundregistrene.
        </p>

        {/* Wide Search Bar */}
        <div className="trust-search-wrapper" ref={searchBoxRef}>
          <div className="trust-search-box">
            <Search className="trust-search-icon" size={16} />
            <input
              type="text"
              className="trust-search-input"
              placeholder="Search company name or organisation number (e.g. Equinor, DNB, 923609016)..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => query.trim() && setShowDropdown(true)}
              aria-label="Search Norwegian companies"
            />
            {isSearching && (
              <div className="trust-search-spinner" title="Searching…" />
            )}
            <button
              type="button"
              className="btn btn-primary trust-search-btn"
              onClick={() => {
                if (query.trim() && results.length > 0) {
                  handleSelect(results[0].org_number);
                } else {
                  const el = document.getElementById("leaderboard");
                  if (el) el.scrollIntoView({ behavior: "smooth" });
                }
              }}
            >
              <span>Explore Leaderboard</span>
            </button>
          </div>

          {/* Autocomplete Results Dropdown */}
          {showDropdown && results.length > 0 && (
            <div className="trust-search-dropdown">
              <div className="trust-dropdown-header">
                <span>Verified Match Results ({results.length})</span>
                <span style={{ fontSize: "0.68rem", color: "var(--text-muted)" }}>Press Esc to dismiss</span>
              </div>
              {results.slice(0, 6).map((item) => {
                const initials = getInitials(item.name);
                return (
                  <div
                    key={item.org_number}
                    className="trust-dropdown-row"
                    onClick={() => handleSelect(item.org_number)}
                  >
                    <div className="trust-row-logo">{initials}</div>
                    <div className="trust-row-info">
                      <div className="trust-row-name-line">
                        <span className="trust-row-name">{item.name}</span>
                        {item.rank && <span className="trust-row-rank">#{item.rank}</span>}
                      </div>
                      <div className="trust-row-meta">
                        <span className="trust-row-org">{item.org_number}</span>
                        <span>·</span>
                        <span className="trust-row-sector">{item.category_name || "Enterprise"}</span>
                        <span>·</span>
                        <span className="trust-row-loc">{item.city || item.municipality || "Norway"}</span>
                      </div>
                    </div>
                    <div className="trust-row-metrics">
                      <div className="trust-row-rev">
                        {item.revenue != null ? formatCurrency(item.revenue, item.currency) : "No Filing"}
                      </div>
                      <span className="trust-row-view-btn">
                        View <ArrowRight size={11} />
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {showDropdown && !isSearching && results.length === 0 && query.trim() && (
            <div className="trust-search-dropdown trust-dropdown-empty">
              No matching companies found for "{query}". Try searching by 9-digit org number.
            </div>
          )}
        </div>

        {/* Quick Category Jump Chips */}
        <div className="trust-hero-quick-jump">
          <span className="trust-hero-jump-label">Popular Sectors:</span>
          <div className="trust-hero-chips-wrap">
            {quickSectors.map((sec) => (
              <button
                key={sec.id}
                type="button"
                className={`trust-hero-chip ${selectedCategory === sec.id ? "active" : ""}`}
                onClick={() => handleCategoryClick(sec.id)}
              >
                {sec.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
