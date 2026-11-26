import React, { useState, useEffect, useRef } from "react";
import {
  Search,
  Sparkles,
  ArrowRight,
  Building,
  MapPin,
  TrendingUp,
  X,
  Command,
  ShieldCheck,
  Zap,
  Globe,
  Flame,
  Laptop,
  Fish
} from "lucide-react";
import { searchCompanies, formatCurrency } from "@/api";

export default function PromptCommandHero({
  searchQuery = "",
  onSearchChange,
  onSelectCompany,
  onAskAI,
  onSelectCategory,
}) {
  const [query, setQuery] = useState(searchQuery || "");
  const [results, setResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const inputRef = useRef(null);
  const heroRef = useRef(null);

  // Sync internal query with external searchQuery if changed externally
  useEffect(() => {
    setQuery(searchQuery || "");
  }, [searchQuery]);

  // Debounced live autocomplete
  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      setShowDropdown(false);
      return;
    }

    const timer = setTimeout(() => {
      setIsSearching(true);
      searchCompanies(query.trim())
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
      if (heroRef.current && !heroRef.current.contains(e.target)) {
        setShowDropdown(false);
        setIsFocused(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Global keyboard shortcut: Ctrl+K or Cmd+K focuses prompt
  useEffect(() => {
    function handleKeyDown(e) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const handleCompanyClick = (orgNumber) => {
    setShowDropdown(false);
    if (onSelectCompany) {
      onSelectCompany(orgNumber);
    }
  };

  const handleInputChange = (val) => {
    setQuery(val);
    if (onSearchChange) {
      onSearchChange(val);
    }
  };

  const handleClear = () => {
    setQuery("");
    setResults([]);
    setShowDropdown(false);
    if (onSearchChange) {
      onSearchChange("");
    }
    inputRef.current?.focus();
  };

  const handleSubmit = (e) => {
    e?.preventDefault();
    const clean = query.trim();
    if (!clean) return;

    // Check if natural language question -> trigger AI Assistant
    const isQuestion =
      clean.includes("?") ||
      /^(who|what|which|how|why|is|are|tell|compare|find)/i.test(clean);

    if (isQuestion && onAskAI) {
      setShowDropdown(false);
      onAskAI(clean);
      return;
    }

    // If top result is an exact match org number or company
    if (results.length === 1 || results[0]?.org_number === clean) {
      handleCompanyClick(results[0].org_number);
      return;
    }

    setShowDropdown(false);
    if (onSearchChange) {
      onSearchChange(clean);
    }
    const el = document.getElementById("leaderboard");
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  const handleSuggestedSearch = (type, value) => {
    if (type === "clear") {
      handleClear();
      const el = document.getElementById("leaderboard");
      if (el) el.scrollIntoView({ behavior: "smooth" });
    } else if (type === "ai" && onAskAI) {
      onAskAI(value);
    } else if (type === "category" && onSelectCategory) {
      onSelectCategory(value);
      const el = document.getElementById("leaderboard");
      if (el) el.scrollIntoView({ behavior: "smooth" });
    } else if (type === "search") {
      handleInputChange(value);
      const el = document.getElementById("leaderboard");
      if (el) el.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <section className="unified-discovery-hero-panel" ref={heroRef} aria-label="Official Norway Enterprise Discovery">
      <div className="discovery-hero-content">
        {/* 1. Small source-status badge */}
        <div className="discovery-source-badge">
          <ShieldCheck size={12} className="source-badge-shield" aria-hidden="true" />
          <span className="source-badge-text">BRREG DATA SOURCE · STATUTORY REGISTRY</span>
        </div>

        {/* 2. Main heading */}
        <h1 className="discovery-hero-heading">
          Discover Norway’s Top Enterprises
        </h1>

        {/* 3. Supporting description */}
        <p className="discovery-hero-subtext">
          Explore verified company records, compare reported financials, and discover Norway's leading businesses.
        </p>

        {/* 4. One primary prominent search bar */}
        <form
          className={`discovery-primary-search-box ${isFocused ? "focused" : ""}`}
          onSubmit={handleSubmit}
          role="search"
        >
          <div className="search-box-left-icon">
            <Search size={16} className="primary-search-icon" aria-hidden="true" />
          </div>

          <input
            ref={inputRef}
            type="text"
            className="discovery-primary-search-input"
            placeholder="Search company, organization number, industry, or municipality…"
            value={query}
            onChange={(e) => handleInputChange(e.target.value)}
            onFocus={() => {
              setIsFocused(true);
              if (query.trim() && results.length > 0) setShowDropdown(true);
            }}
            aria-label="Search company, organization number, industry, or municipality"
          />

          <div className="search-box-right-actions">
            {query && (
              <button
                type="button"
                className="search-clear-action-btn"
                onClick={handleClear}
                title="Clear search query"
                aria-label="Clear search"
              >
                <X size={13} />
              </button>
            )}

            <div className="search-keyboard-hint" title="Press Ctrl+K or ⌘K to search">
              <Command size={10} aria-hidden="true" />
              <span>K</span>
            </div>

            <button
              type="submit"
              className="search-primary-submit-btn"
              title="Execute company search"
              aria-label="Search"
            >
              <span>Search</span>
              <ArrowRight size={13} aria-hidden="true" />
            </button>
          </div>
        </form>

        {/* Autocomplete live match dropdown */}
        {showDropdown && results.length > 0 && (
          <div className="discovery-autocomplete-dropdown" role="listbox">
            <div className="autocomplete-header">
              <span>Matching Verified Companies ({results.length})</span>
              <span className="autocomplete-tip">Click company for financial dossier</span>
            </div>
            <div className="autocomplete-list">
              {results.slice(0, 5).map((item) => (
                <div
                  key={item.org_number}
                  className="autocomplete-item"
                  onClick={() => handleCompanyClick(item.org_number)}
                  role="option"
                  aria-selected="false"
                  tabIndex={0}
                >
                  <div className="autocomplete-item-avatar">
                    {(item.name || "CO").slice(0, 2).toUpperCase()}
                  </div>
                  <div className="autocomplete-item-info">
                    <div className="autocomplete-item-title-row">
                      <strong className="autocomplete-item-name">{item.name}</strong>
                      <span className="autocomplete-item-org">#{item.org_number}</span>
                    </div>
                    <div className="autocomplete-item-meta">
                      {item.city && <span><MapPin size={10} /> {item.city}</span>}
                      {item.industry && <span className="autocomplete-item-tag">{item.industry}</span>}
                    </div>
                  </div>
                  <div className="autocomplete-item-revenue">
                    <span className="autocomplete-revenue-num">
                      {item.revenue_formatted || formatCurrency(item.revenue_nok || 0, "NOK")}
                    </span>
                    <span className="autocomplete-revenue-lbl">Turnover</span>
                  </div>
                </div>
              ))}
            </div>
            {onAskAI && (
              <div className="autocomplete-footer">
                <button
                  type="button"
                  className="autocomplete-ai-prompt-btn"
                  onClick={() => {
                    onAskAI(`Tell me about companies matching "${query}"`);
                    setShowDropdown(false);
                  }}
                >
                  <Sparkles size={11} />
                  <span>Ask AI Assistant about "{query}"</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* 5. Compact row of suggested searches */}
        <div className="discovery-suggested-searches-row" aria-label="Suggested searches">
          <span className="suggested-searches-label">SUGGESTIONS:</span>

          <button
            type="button"
            className="suggested-search-chip"
            onClick={() => handleSuggestedSearch("clear")}
            title="Sort by highest verified revenue"
          >
            <span>Highest verified revenue</span>
          </button>

          <button
            type="button"
            className="suggested-search-chip"
            onClick={() => handleSuggestedSearch("ai", "Compare Equinor and Telenor financial performance")}
            title="Compare Equinor and Telenor"
          >
            <Sparkles size={10} className="chip-ai-icon" />
            <span>Compare Equinor vs Telenor</span>
          </button>

          <button
            type="button"
            className="suggested-search-chip"
            onClick={() => handleSuggestedSearch("category", "energy-resources")}
            title="View energy & industrial corporations"
          >
            <Flame size={10} className="chip-energy-icon" />
            <span>Energy companies</span>
          </button>

          <button
            type="button"
            className="suggested-search-chip"
            onClick={() => handleSuggestedSearch("category", "tech-software")}
            title="View software & technology corporations"
          >
            <Laptop size={10} className="chip-tech-icon" />
            <span>Software & technology companies</span>
          </button>

          <button
            type="button"
            className="suggested-search-chip"
            onClick={() => handleSuggestedSearch("category", "seafood-aquaculture")}
            title="View seafood & marine corporations"
          >
            <span>Seafood leaders</span>
          </button>
        </div>
      </div>
    </section>
  );
}
