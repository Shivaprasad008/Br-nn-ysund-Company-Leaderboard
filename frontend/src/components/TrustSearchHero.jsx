import React, { useState, useEffect, useRef } from "react";
import { Search, ArrowRight, Building, MapPin, Layers, CheckCircle } from "lucide-react";
import { searchCompanies, formatCurrency } from "../api";

export default function TrustSearchHero({ onSelectCompany, onSelectCategory, selectedCategory, categories = [] }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const searchBoxRef = useRef(null);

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
    }, 200);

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

  const getInitials = (name) => {
    if (!name) return "NO";
    const parts = name.split(" ").filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  return (
    <section className="trust-hero-section">
      <div className="trust-hero-container">
        {/* Small BRREG Verification Indicator */}
        <div className="trust-hero-badge">
          <span className="live-pulse" />
          <span>Verified BRREG Data Grounding</span>
        </div>

        {/* Compact Title (26-28px) */}
        <h1 className="trust-hero-title">
          Official Norwegian Company Intelligence
        </h1>

        <p className="trust-hero-subtitle">
          Verified company financials, revenue rankings and statutory business data from official Norwegian sources.
        </p>

        {/* Centered Compact Search Bar */}
        <div className="trust-search-wrapper" ref={searchBoxRef}>
          <div className="trust-search-box">
            <Search className="trust-search-icon" size={17} />
            <input
              type="text"
              className="trust-search-input"
              placeholder='Search by company name, org number, industry, or location…'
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
              onClick={() => query.trim() && setShowDropdown(true)}
            >
              <span>Search</span>
            </button>
          </div>

          {/* Autocomplete Results Dropdown */}
          {showDropdown && results.length > 0 && (
            <div className="trust-search-dropdown">
              <div className="trust-dropdown-header">
                <span>Verified Match Results ({results.length})</span>
                <span style={{ fontSize: "0.68rem", color: "var(--text-muted)" }}>Press Esc to dismiss</span>
              </div>
              {results.slice(0, 7).map((item) => {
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
                        <span className="trust-row-sector">{item.category_name || "General"}</span>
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

        {/* Compact Secondary Navigation / Action */}
        <div className="trust-hero-quick-jump">
          <button
            type="button"
            className="hero-jump-sector-btn"
            onClick={() => {
              const el = document.getElementById("leaderboard");
              if (el) el.scrollIntoView({ behavior: "smooth" });
            }}
          >
            <span>Browse Revenue Rankings →</span>
          </button>
        </div>
      </div>
    </section>
  );
}
