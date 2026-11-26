import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  Search, X, Clock, Trophy, RefreshCw, Layers, ArrowRight,
  ShieldCheck, MapPin, Building2, TrendingUp, CheckCircle2,
  ChevronRight, ArrowUpRight, Filter, RotateCcw
} from "lucide-react";
import { formatCurrency, searchCompanies } from "@/api";
import { fetchRecentFilings, fetchLeaderboard } from "@/domains/leaderboard/api";

const PASTEL_ACCENTS = [
  { id: "blue", bg: "rgba(37,99,235,0.06)", border: "rgba(37,99,235,0.18)", accent: "#2563EB", badgeBg: "rgba(37,99,235,0.12)" },
  { id: "emerald", bg: "rgba(16,185,129,0.06)", border: "rgba(16,185,129,0.18)", accent: "#059669", badgeBg: "rgba(16,185,129,0.12)" },
  { id: "purple", bg: "rgba(124,58,237,0.06)", border: "rgba(124,58,237,0.18)", accent: "#7C3AED", badgeBg: "rgba(124,58,237,0.12)" },
  { id: "amber", bg: "rgba(217,119,6,0.06)", border: "rgba(217,119,6,0.18)", accent: "#D97706", badgeBg: "rgba(217,119,6,0.12)" },
];

function getInitials(name) {
  if (!name) return "NO";
  const parts = name.split(" ").filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

function formatRelativeDate(dateStr) {
  if (!dateStr) return "Recent";
  try {
    const d = new Date(dateStr);
    const now = new Date();
    const diffMs = now - d;
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    if (diffDays <= 0) return "Today";
    if (diffDays === 1) return "Yesterday";
    if (diffDays < 7) return `${diffDays}d ago`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)}w ago`;
    if (diffDays < 365) return `${Math.floor(diffDays / 30)}mo ago`;
    return `${Math.floor(diffDays / 365)}y ago`;
  } catch {
    return "Recent";
  }
}

function formatCompactAmount(val, currency = "NOK") {
  if (val == null) return "—";
  const abs = Math.abs(val);
  const curr = currency ? ` ${currency}` : "";
  if (abs >= 1e9) {
    return `${(val / 1e9).toFixed(1).replace(".", ",")} mrd${curr}`;
  }
  if (abs >= 1e6) {
    return `${(val / 1e6).toFixed(1).replace(".", ",")} mill${curr}`;
  }
  return formatCurrency(val, currency);
}

export default function CompanyDiscoveryHome({
  onSelectCompany,
  onNavigateLeaderboard,
  onNavigateRecentFilings,
  onNavigateSectors,
  categories = [],
  years = [],
  municipalities = [],
  selectedCategory = "all",
  onSelectCategory,
  selectedYear = "",
  onSelectYear,
  selectedMunicipality = "all",
  onSelectMunicipality,
  rankingView = "latest_available",
  onSelectRankingView,
  onResetFilters,
}) {
  // Search state
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const searchBoxRef = useRef(null);

  // Section data state
  const [recentFilings, setRecentFilings] = useState([]);
  const [loadingFilings, setLoadingFilings] = useState(true);

  const [topLeaders, setTopLeaders] = useState([]);
  const [loadingLeaders, setLoadingLeaders] = useState(true);

  const [recentUpdates, setRecentUpdates] = useState([]);
  const [loadingUpdates, setLoadingUpdates] = useState(true);

  // 1. Fetch Recently Filed Accounts
  useEffect(() => {
    let cancelled = false;
    setLoadingFilings(true);
    fetchRecentFilings({
      pageSize: 4,
      categoryId: selectedCategory !== "all" ? selectedCategory : null,
    })
      .then((res) => {
        if (!cancelled) {
          setRecentFilings(res.items || []);
          setLoadingFilings(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoadingFilings(false);
      });
    return () => { cancelled = true; };
  }, [selectedCategory]);

  // 2. Fetch Top Revenue Leaders
  useEffect(() => {
    let cancelled = false;
    setLoadingLeaders(true);
    fetchLeaderboard({
      page: 1,
      pageSize: 4,
      categoryId: selectedCategory !== "all" ? selectedCategory : null,
      year: selectedYear ? parseInt(selectedYear) : undefined,
      municipality: selectedMunicipality !== "all" ? selectedMunicipality : null,
      rankingView,
    })
      .then((res) => {
        if (!cancelled) {
          setTopLeaders(res.items || []);
          setLoadingLeaders(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoadingLeaders(false);
      });
    return () => { cancelled = true; };
  }, [selectedCategory, selectedYear, selectedMunicipality, rankingView]);

  // 3. Fetch Recently Updated Companies (Page 2 or offset from leaderboard)
  useEffect(() => {
    let cancelled = false;
    setLoadingUpdates(true);
    fetchLeaderboard({
      page: 2,
      pageSize: 4,
      rankingView: "latest_available",
    })
      .then((res) => {
        if (!cancelled) {
          setRecentUpdates(res.items || []);
          setLoadingUpdates(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoadingUpdates(false);
      });
    return () => { cancelled = true; };
  }, []);

  // 4. Live Search Debounce
  useEffect(() => {
    if (!query.trim()) {
      setSearchResults([]);
      setShowDropdown(false);
      return;
    }

    const timer = setTimeout(() => {
      setIsSearching(true);
      searchCompanies(query, 8)
        .then((res) => {
          setSearchResults(res || []);
          setShowDropdown(true);
          setIsSearching(false);
        })
        .catch(() => {
          setIsSearching(false);
        });
    }, 180);

    return () => clearTimeout(timer);
  }, [query]);

  // Click outside search dropdown
  useEffect(() => {
    function handleClickOutside(e) {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const hasActiveFilters =
    selectedCategory !== "all" ||
    selectedYear !== "" ||
    selectedMunicipality !== "all" ||
    rankingView !== "latest_available";

  return (
    <div className="discovery-home-wrapper">
      <div className="discovery-home-container">
        {/* ── 1. CLEAN DISCOVERY HERO ─────────────────────────────────── */}
        <section className="discovery-hero-section">
          <div className="discovery-badge-pill">
            <span className="discovery-live-dot" />
            <ShieldCheck size={12} color="#2563EB" />
            <span>Official Brønnøysundregistrene Statutory Data</span>
          </div>

          <h1 className="discovery-hero-title">
            Discover Norway's Leading Companies
          </h1>
          <p className="discovery-hero-sub">
            Search verified financial accounts, official revenue rankings, and corporate filings across 900,000+ Norwegian enterprises.
          </p>

          {/* ── 2. PROMINENT SEARCH FIELD ─────────────────────────────── */}
          <div className="discovery-search-box-wrap" ref={searchBoxRef}>
            <div className="discovery-search-input-box">
              <Search size={18} className="discovery-search-icon" />
              <input
                type="text"
                className="discovery-search-input"
                placeholder="Search by company name, 9-digit org. number, industry, or municipality..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onFocus={() => { if (searchResults.length > 0) setShowDropdown(true); }}
                aria-label="Search Norwegian companies"
              />
              {query && (
                <button
                  type="button"
                  className="discovery-search-clear"
                  onClick={() => { setQuery(""); setSearchResults([]); setShowDropdown(false); }}
                  aria-label="Clear search"
                >
                  <X size={15} />
                </button>
              )}
            </div>

            {/* Instant Search Dropdown */}
            {showDropdown && (
              <div className="discovery-search-dropdown" role="listbox">
                {isSearching ? (
                  <div className="discovery-dropdown-loading">Searching official registry…</div>
                ) : searchResults.length > 0 ? (
                  searchResults.map((item) => (
                    <div
                      key={item.org_number}
                      className="discovery-dropdown-item"
                      onClick={() => {
                        setShowDropdown(false);
                        setQuery("");
                        onSelectCompany(item.org_number);
                      }}
                      role="option"
                    >
                      <div className="discovery-item-avatar">{getInitials(item.name)}</div>
                      <div className="discovery-item-info">
                        <div className="discovery-item-title">
                          <span className="discovery-item-name">{item.name}</span>
                          <span className="discovery-item-org font-mono">{item.org_number}</span>
                        </div>
                        <div className="discovery-item-meta">
                          <span>{item.category_name || "Enterprise"}</span>
                          {item.municipality && <span>· {item.municipality}</span>}
                        </div>
                      </div>
                      <div className="discovery-item-rev font-mono">
                        {item.latest_revenue ? formatCompactAmount(item.latest_revenue, item.currency) : "—"}
                        <ArrowUpRight size={13} className="discovery-item-arrow" />
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="discovery-dropdown-empty">
                    No verified enterprises matched "{query}"
                  </div>
                )}
              </div>
            )}
          </div>

          {/* ── 3. COMPACT INLINE FILTERS ROW ─────────────────────────── */}
          <div className="discovery-filters-row">
            {/* Industry Filter */}
            <div className="discovery-filter-control">
              <label className="discovery-filter-label" htmlFor="df-industry">Industry</label>
              <select
                id="df-industry"
                className="discovery-select"
                value={selectedCategory}
                onChange={(e) => onSelectCategory && onSelectCategory(e.target.value)}
              >
                <option value="all">All Industries ({categories.length})</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>

            {/* Financial Year Filter */}
            <div className="discovery-filter-control">
              <label className="discovery-filter-label" htmlFor="df-year">Fiscal Year</label>
              <select
                id="df-year"
                className="discovery-select"
                value={selectedYear}
                onChange={(e) => onSelectYear && onSelectYear(e.target.value)}
              >
                <option value="">Latest Available</option>
                {years.map((y) => (
                  <option key={y} value={String(y)}>{y}</option>
                ))}
              </select>
            </div>

            {/* Location / Municipality Filter */}
            <div className="discovery-filter-control">
              <label className="discovery-filter-label" htmlFor="df-location">Location</label>
              <select
                id="df-location"
                className="discovery-select"
                value={selectedMunicipality}
                onChange={(e) => onSelectMunicipality && onSelectMunicipality(e.target.value)}
              >
                <option value="all">All Locations ({municipalities.length})</option>
                {municipalities.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>

            {/* Ranking View Filter */}
            <div className="discovery-filter-control">
              <label className="discovery-filter-label" htmlFor="df-scope">Ranking View</label>
              <select
                id="df-scope"
                className="discovery-select"
                value={rankingView}
                onChange={(e) => onSelectRankingView && onSelectRankingView(e.target.value)}
              >
                <option value="latest_available">Latest Verified</option>
                <option value="common_year">Common Year</option>
              </select>
            </div>

            {/* Reset Filters Action */}
            {hasActiveFilters && (
              <button
                type="button"
                className="discovery-reset-btn"
                onClick={onResetFilters}
                title="Reset all active filters"
              >
                <RotateCcw size={12} />
                <span>Reset</span>
              </button>
            )}
          </div>
        </section>

        {/* ── 4. SECTION 1: RECENTLY FILED ACCOUNTS ────────────────────── */}
        <section className="discovery-section">
          <div className="discovery-section-header">
            <div className="discovery-section-title-wrap">
              <div className="discovery-section-icon-dot emerald" />
              <h2 className="discovery-section-title">Recently Filed Accounts</h2>
              <span className="discovery-section-hint">
                Latest statutory annual accounts submitted to Regnskapsregisteret
              </span>
            </div>
            {onNavigateRecentFilings && (
              <button
                type="button"
                className="discovery-section-link"
                onClick={onNavigateRecentFilings}
              >
                <span>View all recent filings</span>
                <ArrowRight size={13} />
              </button>
            )}
          </div>

          <div className="discovery-cards-grid">
            {loadingFilings ? (
              [1, 2, 3, 4].map((n) => (
                <div key={n} className="discovery-card skeleton">
                  <div className="discovery-card-skel-line" style={{ width: "60%" }} />
                  <div className="discovery-card-skel-line" style={{ width: "40%" }} />
                  <div className="discovery-card-skel-line" style={{ width: "75%" }} />
                </div>
              ))
            ) : recentFilings.length > 0 ? (
              recentFilings.map((company, idx) => {
                const accent = PASTEL_ACCENTS[idx % PASTEL_ACCENTS.length];
                const rev = company.revenue_nok != null ? company.revenue_nok : company.revenue;
                const curr = company.revenue_nok != null ? "NOK" : company.currency || "NOK";
                return (
                  <div
                    key={company.org_number}
                    className="discovery-card"
                    onClick={() => onSelectCompany(company.org_number)}
                    tabIndex={0}
                    role="button"
                    aria-label={`View financial profile for ${company.name}`}
                  >
                    <div className="discovery-card-top">
                      <div className="discovery-avatar" style={{ background: accent.badgeBg, color: accent.accent }}>
                        {getInitials(company.name)}
                      </div>
                      <div className="discovery-card-identity">
                        <div className="discovery-card-name" title={company.name}>{company.name}</div>
                        <div className="discovery-card-sub font-mono">Org. {company.org_number}</div>
                      </div>
                      <div className="discovery-card-time-badge">
                        <Clock size={10} />
                        <span>{formatRelativeDate(company.retrieved_at)}</span>
                      </div>
                    </div>

                    <div className="discovery-card-meta-row">
                      <span className="discovery-pill-tag" title={company.category_name || "Enterprise"}>
                        {company.category_name || "Enterprise"}
                      </span>
                      {company.city || company.municipality ? (
                        <span className="discovery-pill-location">
                          <MapPin size={10} />
                          <span>{company.city || company.municipality}</span>
                        </span>
                      ) : null}
                    </div>

                    <div className="discovery-card-bottom">
                      <div className="discovery-metric-box">
                        <span className="discovery-metric-label">Verified Revenue</span>
                        <span className="discovery-metric-val font-mono">
                          {formatCompactAmount(rev, curr)}
                        </span>
                      </div>
                      <div className="discovery-card-badges">
                        <span className="discovery-fy-badge">FY{company.financial_year || 2025}</span>
                        {company.rank ? (
                          <span className="discovery-rank-badge font-mono">#{company.rank}</span>
                        ) : null}
                      </div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="discovery-empty-state">
                No recent filing accounts available for this selection.
              </div>
            )}
          </div>
        </section>

        {/* ── 5. SECTION 2: TOP REVENUE LEADERS ───────────────────────── */}
        <section className="discovery-section">
          <div className="discovery-section-header">
            <div className="discovery-section-title-wrap">
              <div className="discovery-section-icon-dot blue" />
              <h2 className="discovery-section-title">Top Revenue Leaders</h2>
              <span className="discovery-section-hint">
                Leading Norwegian enterprises ranked by NOK-normalized statutory turnover
              </span>
            </div>
            {onNavigateLeaderboard && (
              <button
                type="button"
                className="discovery-section-link"
                onClick={onNavigateLeaderboard}
              >
                <span>View full leaderboard (#1–#100+)</span>
                <ArrowRight size={13} />
              </button>
            )}
          </div>

          <div className="discovery-cards-grid">
            {loadingLeaders ? (
              [1, 2, 3, 4].map((n) => (
                <div key={n} className="discovery-card skeleton">
                  <div className="discovery-card-skel-line" style={{ width: "60%" }} />
                  <div className="discovery-card-skel-line" style={{ width: "40%" }} />
                  <div className="discovery-card-skel-line" style={{ width: "75%" }} />
                </div>
              ))
            ) : topLeaders.length > 0 ? (
              topLeaders.map((company, idx) => {
                const rankNum = company.rank || idx + 1;
                const rev = company.revenue_nok != null ? company.revenue_nok : company.revenue;
                const curr = company.revenue_nok != null ? "NOK" : company.currency || "NOK";
                return (
                  <div
                    key={company.org_number}
                    className="discovery-card leader-card"
                    onClick={() => onSelectCompany(company.org_number)}
                    tabIndex={0}
                    role="button"
                    aria-label={`View financial profile for ${company.name}`}
                  >
                    <div className="discovery-card-top">
                      <div className="discovery-avatar leader-avatar">
                        {getInitials(company.name)}
                      </div>
                      <div className="discovery-card-identity">
                        <div className="discovery-card-name" title={company.name}>{company.name}</div>
                        <div className="discovery-card-sub font-mono">Org. {company.org_number}</div>
                      </div>
                      <div className={`discovery-leader-rank font-mono rank-${rankNum}`}>
                        #{rankNum}
                      </div>
                    </div>

                    <div className="discovery-card-meta-row">
                      <span className="discovery-pill-tag" title={company.category_name || "Enterprise"}>
                        {company.category_name || "Enterprise"}
                      </span>
                      {company.city || company.municipality ? (
                        <span className="discovery-pill-location">
                          <MapPin size={10} />
                          <span>{company.city || company.municipality}</span>
                        </span>
                      ) : null}
                    </div>

                    <div className="discovery-card-bottom">
                      <div className="discovery-metric-box">
                        <span className="discovery-metric-label">Statutory Revenue</span>
                        <span className="discovery-metric-val font-mono">
                          {formatCompactAmount(rev, curr)}
                        </span>
                      </div>
                      <div className="discovery-card-badges">
                        <span className="discovery-fy-badge">FY{company.financial_year || 2025}</span>
                        {company.operating_profit != null && (
                          <span className={`discovery-profit-badge font-mono ${company.operating_profit >= 0 ? "positive" : "negative"}`}>
                            {company.operating_profit >= 0 ? "+" : ""}{formatCompactAmount(company.operating_profit, curr)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="discovery-empty-state">
                No revenue ranking leaders found for this selection.
              </div>
            )}
          </div>
        </section>

        {/* ── 6. SECTION 3: RECENTLY UPDATED COMPANIES ───────────────── */}
        <section className="discovery-section">
          <div className="discovery-section-header">
            <div className="discovery-section-title-wrap">
              <div className="discovery-section-icon-dot purple" />
              <h2 className="discovery-section-title">Recently Updated Companies</h2>
              <span className="discovery-section-hint">
                Commercial enterprises with verified registry changes & fiscal updates
              </span>
            </div>
            {onNavigateLeaderboard && (
              <button
                type="button"
                className="discovery-section-link"
                onClick={onNavigateLeaderboard}
              >
                <span>View directory</span>
                <ArrowRight size={13} />
              </button>
            )}
          </div>

          <div className="discovery-cards-grid">
            {loadingUpdates ? (
              [1, 2, 3, 4].map((n) => (
                <div key={n} className="discovery-card skeleton">
                  <div className="discovery-card-skel-line" style={{ width: "60%" }} />
                  <div className="discovery-card-skel-line" style={{ width: "40%" }} />
                  <div className="discovery-card-skel-line" style={{ width: "75%" }} />
                </div>
              ))
            ) : recentUpdates.length > 0 ? (
              recentUpdates.map((company, idx) => {
                const accent = PASTEL_ACCENTS[idx % PASTEL_ACCENTS.length];
                const rev = company.revenue_nok != null ? company.revenue_nok : company.revenue;
                const curr = company.revenue_nok != null ? "NOK" : company.currency || "NOK";
                return (
                  <div
                    key={company.org_number}
                    className="discovery-card"
                    onClick={() => onSelectCompany(company.org_number)}
                    tabIndex={0}
                    role="button"
                    aria-label={`View financial profile for ${company.name}`}
                  >
                    <div className="discovery-card-top">
                      <div className="discovery-avatar" style={{ background: accent.badgeBg, color: accent.accent }}>
                        {getInitials(company.name)}
                      </div>
                      <div className="discovery-card-identity">
                        <div className="discovery-card-name" title={company.name}>{company.name}</div>
                        <div className="discovery-card-sub font-mono">Org. {company.org_number}</div>
                      </div>
                      <span className="discovery-verified-badge">
                        <CheckCircle2 size={10} color="#16A34A" />
                        <span>Verified</span>
                      </span>
                    </div>

                    <div className="discovery-card-meta-row">
                      <span className="discovery-pill-tag" title={company.category_name || "Enterprise"}>
                        {company.category_name || "Enterprise"}
                      </span>
                      {company.city || company.municipality ? (
                        <span className="discovery-pill-location">
                          <MapPin size={10} />
                          <span>{company.city || company.municipality}</span>
                        </span>
                      ) : null}
                    </div>

                    <div className="discovery-card-bottom">
                      <div className="discovery-metric-box">
                        <span className="discovery-metric-label">Annual Turnover</span>
                        <span className="discovery-metric-val font-mono">
                          {formatCompactAmount(rev, curr)}
                        </span>
                      </div>
                      <div className="discovery-card-badges">
                        <span className="discovery-fy-badge">FY{company.financial_year || 2025}</span>
                        {company.rank ? (
                          <span className="discovery-rank-badge font-mono">#{company.rank}</span>
                        ) : null}
                      </div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="discovery-empty-state">
                No recently updated companies found.
              </div>
            )}
          </div>
        </section>

        {/* ── 7. SECTION 4: EXPLORE BY INDUSTRY ───────────────────────── */}
        {categories.length > 0 && (
          <section className="discovery-section">
            <div className="discovery-section-header">
              <div className="discovery-section-title-wrap">
                <div className="discovery-section-icon-dot amber" />
                <h2 className="discovery-section-title">Explore by Industry</h2>
                <span className="discovery-section-hint">
                  Norwegian commercial sectors categorized by official NACE economic codes
                </span>
              </div>
              {onNavigateSectors && (
                <button
                  type="button"
                  className="discovery-section-link"
                  onClick={onNavigateSectors}
                >
                  <span>All sectors</span>
                  <ArrowRight size={13} />
                </button>
              )}
            </div>

            <div className="discovery-sectors-grid">
              {categories.slice(0, 8).map((cat, idx) => {
                const accent = PASTEL_ACCENTS[idx % PASTEL_ACCENTS.length];
                return (
                  <div
                    key={cat.id}
                    className="discovery-sector-card"
                    onClick={() => {
                      if (onSelectCategory) onSelectCategory(cat.id);
                      if (onNavigateLeaderboard) onNavigateLeaderboard();
                    }}
                    role="button"
                    tabIndex={0}
                    title={`View companies in ${cat.name}`}
                  >
                    <div className="discovery-sector-top">
                      <div className="discovery-sector-icon-box" style={{ background: accent.badgeBg, color: accent.accent }}>
                        <Layers size={14} />
                      </div>
                      <span className="discovery-sector-count font-mono">
                        {cat.company_count || 0} co.
                      </span>
                    </div>

                    <div className="discovery-sector-name">{cat.name}</div>
                    
                    <div className="discovery-sector-footer">
                      <div className="discovery-sector-rev font-mono">
                        {cat.total_revenue_nok ? formatCompactAmount(cat.total_revenue_nok, "NOK") : "—"}
                      </div>
                      <ChevronRight size={14} className="discovery-sector-arrow" />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* ── 8. CLEAR CALL-TO-ACTION TO FULL LEADERBOARD ──────────────── */}
        <section className="discovery-cta-card">
          <div className="discovery-cta-content">
            <div className="discovery-cta-icon-box">
              <Trophy size={20} color="#2563EB" />
            </div>
            <div className="discovery-cta-text">
              <h3 className="discovery-cta-title">
                Explore the Complete Norway Revenue Leaderboard
              </h3>
              <p className="discovery-cta-desc">
                Sort, filter, and analyze all ranked Norwegian enterprises with advanced scope toggles, detailed audit sources, and high-density tabular view.
              </p>
            </div>
          </div>
          <button
            type="button"
            className="discovery-cta-btn"
            onClick={onNavigateLeaderboard}
          >
            <span>View Full Leaderboard (#1–#100+)</span>
            <ArrowRight size={15} />
          </button>
        </section>
      </div>
    </div>
  );
}
