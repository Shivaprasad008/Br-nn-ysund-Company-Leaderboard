import React, { useState, useEffect } from "react";
import Navbar from "./components/Navbar";
import StatsBar from "./components/StatsBar";
import PerformanceFlow from "./components/PerformanceFlow";
import AdSlot from "./components/AdSlot";
import FeaturedCompanyCards from "./components/FeaturedCompanyCards";
import LeaderboardRows from "./components/LeaderboardRows";
import NorwayOverviewMap from "./components/NorwayOverviewMap";
import CategoryGrid from "./components/CategoryGrid";
import MethodologyView from "./components/MethodologyView";
import CompanyModal from "./components/CompanyModal";
import UploadPage from "./components/UploadPage";
import AboutView from "./components/AboutView";
import AIChat from "./components/AIChat";
import DailyAnalytics from "./components/DailyAnalytics";
import PerformanceGraph from "./components/PerformanceGraph";
import AuthModal from "./components/AuthModal";
import UserProfileModal from "./components/UserProfileModal";
import { 
  fetchLeaderboard, 
  fetchCategories, 
  fetchYears, 
  fetchMunicipalities, 
  fetchPlatformStats,
  fetchCurrentUser,
  logoutUser,
  formatCurrency
} from "./api";
import { 
  Trophy, Calendar, MapPin, DollarSign, TrendingUp, 
  TrendingDown, Database, ArrowRight, Layers, Map, Activity, 
  BarChart3, ShieldCheck, ExternalLink, HelpCircle, Search
} from "lucide-react";
import { AINodeIcon } from "./components/Navbar";

// ---------------------------------------------------------------------------
// Theme hook (Zero layout shift: classes only toggle color variables)
// ---------------------------------------------------------------------------
function useTheme() {
  const [dark, setDark] = useState(() => {
    if (typeof window === "undefined") return false;
    return localStorage.getItem("theme") === "dark";
  });

  useEffect(() => {
    if (dark) {
      document.body.classList.add("theme-dark");
      localStorage.setItem("theme", "dark");
    } else {
      document.body.classList.remove("theme-dark");
      localStorage.setItem("theme", "light");
    }
  }, [dark]);

  return [dark, setDark];
}

// ---------------------------------------------------------------------------
// Main App Component
// ---------------------------------------------------------------------------
export default function App() {
  const [activeView, setActiveView] = useState("leaderboard");
  const [selectedOrg, setSelectedOrg] = useState(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiInitialQuestion, setAiInitialQuestion] = useState("");
  const [dark, setDark] = useTheme();

  // Authentication states
  const [currentUser, setCurrentUser] = useState(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState("login");
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  // Performance graph company selection (defaults to #1 company)
  const [graphOrgNumber, setGraphOrgNumber] = useState(null);

  // Filters
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedYear, setSelectedYear] = useState("");
  const [selectedMunicipality, setSelectedMunicipality] = useState("all");
  const [selectedCurrency, setSelectedCurrency] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 25;

  // Data
  const [leaderboard, setLeaderboard] = useState({ items: [], totalCount: 0, totalPages: 1 });
  const [categories, setCategories] = useState([]);
  const [years, setYears] = useState([]);
  const [municipalities, setMunicipalities] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  // Initialize session & lookup data
  useEffect(() => {
    fetchCurrentUser().then(setCurrentUser).catch(() => {});
    fetchCategories().then(setCategories).catch(console.error);
    fetchYears().then(setYears).catch(console.error);
    fetchMunicipalities().then(setMunicipalities).catch(console.error);
    fetchPlatformStats().then(setStats).catch(console.error);
  }, []);

  // Fetch leaderboard whenever filters change
  useEffect(() => {
    setLoading(true);
    fetchLeaderboard({
      categoryId: selectedCategory,
      year: selectedYear ? parseInt(selectedYear) : undefined,
      municipality: selectedMunicipality,
      currency: selectedCurrency,
      page,
      pageSize
    })
      .then((res) => {
        setLeaderboard({
          items: res.items || [],
          totalCount: res.total_count || 0,
          totalPages: res.total_pages || 1
        });
        if (res.items && res.items.length > 0 && !graphOrgNumber) {
          setGraphOrgNumber(res.items[0].org_number);
        }
        setLoading(false);
      })
      .catch((err) => {
        console.error("Failed to load leaderboard:", err);
        setLoading(false);
      });
  }, [selectedCategory, selectedYear, selectedMunicipality, selectedCurrency, page]);

  // Client-side quick search filter on current page items
  const displayedItems = React.useMemo(() => {
    if (!searchQuery.trim()) return leaderboard.items;
    const q = searchQuery.toLowerCase().trim();
    return (leaderboard.items || []).filter((item) =>
      item.name?.toLowerCase().includes(q) ||
      item.org_number?.includes(q) ||
      item.city?.toLowerCase().includes(q) ||
      item.municipality?.toLowerCase().includes(q) ||
      item.category_name?.toLowerCase().includes(q)
    );
  }, [leaderboard.items, searchQuery]);

  const handleSelectCategoryFromGrid = (catId) => {
    setSelectedCategory(catId);
    setActiveView("leaderboard");
    setPage(1);
  };

  const resetFilters = () => {
    setSelectedCategory("all");
    setSelectedYear("");
    setSelectedMunicipality("all");
    setSelectedCurrency("all");
    setSearchQuery("");
    setPage(1);
  };

  const handleLogout = async () => {
    await logoutUser();
    setCurrentUser(null);
  };

  const openAIWithQuestion = (question = "") => {
    setAiInitialQuestion(question);
    setAiOpen(true);
  };

  const hasActiveFilters = selectedCategory !== "all" || selectedYear !== "" || selectedMunicipality !== "all" || selectedCurrency !== "all" || searchQuery !== "";

  // Ticker items (top 8 companies with revenue)
  const tickerItems = (leaderboard.items || []).slice(0, 8).filter((i) => i.revenue);

  return (
    <div className="app-wrapper">
      {/* 1. Compact Sticky Header (56-64px) */}
      <Navbar
        activeView={activeView}
        setActiveView={setActiveView}
        onSelectCompany={(org) => setSelectedOrg(org)}
        stats={stats}
        onAskAI={openAIWithQuestion}
        dark={dark}
        onToggleTheme={() => setDark((d) => !d)}
        currentUser={currentUser}
        onOpenLogin={() => {
          setAuthModalMode("login");
          setAuthModalOpen(true);
        }}
        onOpenRegister={() => {
          setAuthModalMode("register");
          setAuthModalOpen(true);
        }}
        onOpenProfile={() => setProfileModalOpen(true)}
        onLogout={handleLogout}
      />

      {/* 2. Top-Level Statistics Bar (Section 3: Immediately below header) */}
      <StatsBar
        stats={stats}
        onSelectCompany={(org) => setSelectedOrg(org)}
      />

      <main className="main-content">
        {/* VIEW: Leaderboard / Homepage (Section 43 exact order) */}
        {activeView === "leaderboard" && (
          <div>
            {/* 3. Compact Company Performance Flow (Section 5 & 6) */}
            <PerformanceFlow
              items={leaderboard.items}
              onSelectCompany={(org) => {
                setSelectedOrg(org);
                setGraphOrgNumber(org);
              }}
            />

            {/* Sample Advertisement Banner (Replaces Search Hero Matter) */}
            <AdSlot slotId="home-leaderboard-top" variant="horizontal" />

            {/* 6. Compact Official Enterprise Revenue Ranking (v18 Centered Container) */}
            <div className="leaderboard-section-wrapper">
              <div className="leaderboard-card-surface" id="leaderboard">
                <div className="leaderboard-section-header">
                  <div>
                    <h2 className="leaderboard-title">Official Enterprise Revenue Ranking</h2>
                    <p className="leaderboard-subtitle">
                      Deterministic ranking based on available certified annual accounts.
                    </p>
                  </div>
                  {hasActiveFilters && (
                    <button className="btn btn-secondary btn-sm btn-reset-filters-top" onClick={resetFilters}>
                      Reset Filters
                    </button>
                  )}
                </div>

                {/* Filter Toolbar — Single compact row of 4 dropdowns + search (v18) */}
                <div className="leaderboard-filters-toolbar">
                  {/* Quick Search input */}
                  <div className="filter-group table-search-group">
                    <Search size={13} color="var(--accent-blue)" aria-hidden="true" />
                    <input
                      type="text"
                      className="select-control table-search-input"
                      placeholder="Search company or org #..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      aria-label="Search company or organization number"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        className="table-search-clear-btn"
                        onClick={() => setSearchQuery("")}
                        title="Clear search"
                        aria-label="Clear search"
                      >
                        ×
                      </button>
                    )}
                  </div>

                  <div className="filter-group">
                    <Layers size={13} color="var(--accent-blue)" aria-hidden="true" />
                    <span className="filter-label">Sector:</span>
                    <select
                      className="select-control"
                      value={selectedCategory}
                      onChange={(e) => { setSelectedCategory(e.target.value); setPage(1); }}
                      aria-label="Filter by Sector"
                    >
                      <option value="all">
                        All Sectors ({categories.reduce((acc, c) => acc + (c.company_count || 0), 0) || leaderboard.totalCount})
                      </option>
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name} ({cat.company_count})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="filter-group">
                    <Calendar size={13} color="var(--accent-emerald)" aria-hidden="true" />
                    <span className="filter-label">Fiscal Year:</span>
                    <select
                      className="select-control"
                      value={selectedYear}
                      onChange={(e) => { setSelectedYear(e.target.value); setPage(1); }}
                      aria-label="Filter by Fiscal Year"
                    >
                      <option value="">Latest Reported</option>
                      {years.map((y) => (
                        <option key={y} value={y}>{y}</option>
                      ))}
                    </select>
                  </div>

                  <div className="filter-group">
                    <MapPin size={13} color="var(--accent-amber)" aria-hidden="true" />
                    <span className="filter-label">Municipality:</span>
                    <select
                      className="select-control"
                      value={selectedMunicipality}
                      onChange={(e) => { setSelectedMunicipality(e.target.value); setPage(1); }}
                      aria-label="Filter by Municipality"
                    >
                      <option value="all">All Municipalities</option>
                      {municipalities.map((m) => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                  </div>

                  <div className="filter-group">
                    <DollarSign size={13} color="var(--accent-purple)" aria-hidden="true" />
                    <span className="filter-label">Currency:</span>
                    <select
                      className="select-control"
                      value={selectedCurrency}
                      onChange={(e) => { setSelectedCurrency(e.target.value); setPage(1); }}
                      aria-label="Filter by Currency"
                    >
                      <option value="all">All Currencies</option>
                      <option value="NOK">NOK Only</option>
                      <option value="USD">USD (Multinationals)</option>
                    </select>
                  </div>

                  {hasActiveFilters && (
                    <button
                      className="btn btn-secondary btn-xs btn-reset-compact"
                      onClick={resetFilters}
                      title="Reset all filters"
                    >
                      Reset
                    </button>
                  )}
                </div>

              {/* Leaderboard Table (Compact Financial Performance Grid) */}
              <LeaderboardRows
                items={displayedItems}
                loading={loading}
                page={page}
                totalPages={leaderboard.totalPages}
                totalCount={leaderboard.totalCount}
                onPageChange={(newPage) => setPage(newPage)}
                onSelectCompany={(org) => {
                  setSelectedOrg(org);
                  setGraphOrgNumber(org);
                }}
              />
            </div>
          </div>

            {/* 6. Company Performance Visualization */}
            {graphOrgNumber && (
              <div className="performance-section-card">
                <PerformanceGraph orgNumber={graphOrgNumber} />
              </div>
            )}

            {/* 7. Company Locations Map */}
            {page === 1 && !loading && leaderboard.items.length > 0 && (
              <div className="map-section-card">
                <div className="map-section-header">
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                    <Map size={15} color="var(--accent-blue)" />
                    <h3 style={{ fontSize: "0.92rem", fontWeight: 700, color: "var(--text-primary)", textTransform: "uppercase", letterSpacing: "0.03em" }}>
                      National Enterprise Map
                    </h3>
                  </div>
                  <span style={{ fontSize: "0.72rem", color: "var(--text-muted)", marginLeft: "auto" }}>
                    Verified registered coordinates across Norwegian municipalities
                  </span>
                </div>
                <NorwayOverviewMap
                  items={leaderboard.items}
                  onSelectCompany={(org) => setSelectedOrg(org)}
                />
              </div>
            )}

          </div>
        )}

        {/* VIEW: Data Updates (BRREG Monitor) */}
        {activeView === "live" && (
          <div>
            <div style={{ marginBottom: "1.25rem" }}>
              <h2 style={{ fontSize: "1.2rem", fontWeight: 800, color: "var(--text-primary)", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <Activity size={16} color="var(--accent-emerald)" />
                BRREG Data Monitor & Updates
              </h2>
              <p style={{ fontSize: "0.82rem", color: "var(--text-muted)", marginTop: "2px" }}>
                Official Brønnøysundregistrene snapshot, filing records, and statutory data quality monitors.
              </p>
            </div>
            <DailyAnalytics />

            <div style={{ marginTop: "1.5rem" }}>
              <div style={{ fontSize: "0.88rem", fontWeight: 700, color: "var(--text-primary)", marginBottom: "0.75rem" }}>
                Active Company Rankings ({leaderboard.totalCount} total)
              </div>
              <LeaderboardRows
                items={leaderboard.items}
                loading={loading}
                page={page}
                totalPages={leaderboard.totalPages}
                totalCount={leaderboard.totalCount}
                onPageChange={(newPage) => setPage(newPage)}
                onSelectCompany={(org) => setSelectedOrg(org)}
              />
            </div>
          </div>
        )}

        {/* VIEW: Daily Info */}
        {activeView === "daily" && (
          <div>
            <div style={{ marginBottom: "1.25rem" }}>
              <h2 style={{ fontSize: "1.25rem", fontWeight: 800, color: "var(--text-primary)", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <Layers size={18} color="var(--accent-blue)" />
                Daily Market & Company Information
              </h2>
              <p style={{ fontSize: "0.82rem", color: "var(--text-muted)", marginTop: "2px" }}>
                Daily filing events, data health monitors, and statutory quality flags.
              </p>
            </div>
            <DailyAnalytics />
          </div>
        )}

        {/* VIEW: Map */}
        {activeView === "map" && (
          <div>
            <div style={{ marginBottom: "1.25rem" }}>
              <h2 style={{ fontSize: "1.25rem", fontWeight: 800, color: "var(--text-primary)", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <Map size={18} color="var(--accent-blue)" />
                Company Location Map
              </h2>
              <p style={{ fontSize: "0.82rem", color: "var(--text-muted)", marginTop: "2px" }}>
                All {leaderboard.items.length} companies from the current leaderboard, located and color-coded by profitability.
              </p>
            </div>
            {leaderboard.items.length > 0 ? (
              <NorwayOverviewMap
                items={leaderboard.items}
                onSelectCompany={(org) => setSelectedOrg(org)}
              />
            ) : (
              <div style={{ padding: "3rem", textAlign: "center", color: "var(--text-muted)" }}>
                Loading company data for the map…
              </div>
            )}
          </div>
        )}

        {/* VIEW: Sectors */}
        {activeView === "categories" && (
          <CategoryGrid
            categories={categories}
            onSelectCategory={handleSelectCategoryFromGrid}
          />
        )}

        {/* VIEW: Methodology */}
        {activeView === "methodology" && <MethodologyView />}

        {/* VIEW: Upload Data */}
        {activeView === "upload" && (
          <UploadPage
            onNavigateLeaderboard={() => setActiveView("leaderboard")}
            onSelectCompany={(org) => setSelectedOrg(org)}
          />
        )}

        {/* VIEW: About */}
        {activeView === "about" && (
          <AboutView
            onNavigateLeaderboard={() => setActiveView("leaderboard")}
            onNavigateUpload={() => setActiveView("upload")}
            onAskAI={openAIWithQuestion}
          />
        )}
      </main>

      {/* 9. Professional Enterprise Footer */}
      <footer className="platform-footer">
        <div className="footer-container">
          <div className="footer-grid">
            <div className="footer-col-brand">
              <div className="footer-brand">
                <ShieldCheck size={18} className="text-accent-blue" />
                <span>Norway Company Intelligence</span>
              </div>
              <p className="footer-desc">
                Norway's deterministic corporate intelligence platform. Data is gathered from official annual accounting records in Brønnøysundregistrene (Regnskapsregisteret).
              </p>
              <div className="footer-brreg-tag">
                <span className="status-dot" />
                <span>Verified BRREG Statutory Feeds</span>
              </div>
            </div>

            <div className="footer-col">
              <h4 className="footer-heading">Platform</h4>
              <ul className="footer-links">
                <li><button onClick={() => setActiveView("leaderboard")}>Enterprise Rankings</button></li>
                <li><button onClick={() => setActiveView("live")}>Live Registry Feeds</button></li>
                <li><button onClick={() => setActiveView("categories")}>Industry Sectors</button></li>
                <li><button onClick={() => setActiveView("map")}>National Enterprise Map</button></li>
              </ul>
            </div>

            <div className="footer-col">
              <h4 className="footer-heading">Intelligence</h4>
              <ul className="footer-links">
                <li><button onClick={() => openAIWithQuestion("Who is #1 by revenue?")}>Ask AI Assistant</button></li>
                <li><button onClick={() => setActiveView("upload")}>Ingest & Normalize Data</button></li>
                <li><button onClick={() => setActiveView("methodology")}>Ranking Methodology</button></li>
                <li><button onClick={() => setActiveView("about")}>About Platform</button></li>
              </ul>
            </div>

            <div className="footer-col">
              <h4 className="footer-heading">Account & Access</h4>
              <ul className="footer-links">
                {currentUser ? (
                  <>
                    <li><button onClick={() => setProfileModalOpen(true)}>Profile ({currentUser.full_name?.split(" ")[0]})</button></li>
                    <li><button onClick={handleLogout}>Sign Out</button></li>
                  </>
                ) : (
                  <>
                    <li><button onClick={() => { setAuthModalMode("login"); setAuthModalOpen(true); }}>Sign In</button></li>
                    <li><button onClick={() => { setAuthModalMode("register"); setAuthModalOpen(true); }}>Create Account</button></li>
                  </>
                )}
              </ul>
            </div>
          </div>

          <div className="footer-bottom">
            <div>© {new Date().getFullYear()} Norway Company Intelligence Platform. All rights reserved.</div>
            <div className="footer-bottom-links">
              <span>Deterministic Statutory Data</span>
              <span>·</span>
              <span>Brønnøysundregistrene Transparency</span>
            </div>
          </div>
        </div>
      </footer>

      {/* Floating AI Button */}
      <button
        className={`ai-floating-button ${aiOpen ? "is-open" : ""}`}
        onClick={() => setAiOpen(true)}
        aria-label="Open AI assistant"
      >
        <AINodeIcon size={18} color="#fff" />
        <span>Ask AI</span>
      </button>

      {/* AI Chat Drawer */}
      <AIChat
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        selectedOrg={selectedOrg}
        onSelectCompany={(org) => setSelectedOrg(org)}
        onNavigate={(view) => { setActiveView(view); setAiOpen(false); }}
        initialQuestion={aiInitialQuestion}
      />

      {/* Company Profile Drawer/Modal */}
      {selectedOrg && (
        <CompanyModal
          orgNumber={selectedOrg}
          onClose={() => setSelectedOrg(null)}
        />
      )}

      {/* Authentication Modal */}
      <AuthModal
        isOpen={authModalOpen}
        initialMode={authModalMode}
        onClose={() => setAuthModalOpen(false)}
        onAuthSuccess={(user) => setCurrentUser(user)}
      />

      {/* User Profile Modal */}
      <UserProfileModal
        isOpen={profileModalOpen}
        user={currentUser}
        onClose={() => setProfileModalOpen(false)}
        onLogout={handleLogout}
      />
    </div>
  );
}
