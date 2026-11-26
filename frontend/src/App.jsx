import React, { useState, useEffect } from "react";
import {
  Navbar, PillCategoryNav, TimeRangePillSelector, StatsBar, AdSlot, AboutView, MethodologyView, AINodeIcon, SideAdColumn, MobileAdStrip, AdvertiseModal, TrustSearchHero, PromptCommandHero
} from "./domains/layout";
import {
  LeaderboardShell, LeaderboardRows, NorwayOverviewMap, CategoryGrid, FeaturedCompanyCards, StatutoryRegistryFeed, CompanyDiscoveryHome
} from "./domains/leaderboard";
import {
  CompanyModal, PerformanceFlow
} from "./domains/companies";
import { UploadPage } from "./domains/imports";
import { AIChat, DailyAnalytics, FinancialInsightsView } from "./domains/analytics";
import { AuthModal, UserProfileModal } from "./domains/auth";
import {
  fetchLeaderboard,
  fetchRecentFilings,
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
  BarChart3, ShieldCheck, ExternalLink, HelpCircle, Search, Sparkles, Clock
} from "lucide-react";

// ---------------------------------------------------------------------------
// Theme hook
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

  // Advertisement modal states
  const [advertiseModalOpen, setAdvertiseModalOpen] = useState(false);
  const [advertiseModalTab, setAdvertiseModalTab] = useState("create");
  const handleOpenAdvertise = (tab = "create") => {
    setAdvertiseModalTab(tab);
    setAdvertiseModalOpen(true);
  };


  // Filters
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedYear, setSelectedYear] = useState("");
  const [selectedMunicipality, setSelectedMunicipality] = useState("all");
  const [selectedCurrency, setSelectedCurrency] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [rankingView, setRankingView] = useState("latest_available");  // 'latest_available' | 'common_year'
  const [accountScope, setAccountScope] = useState("entity");  // 'entity' | 'group'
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
      rankingView,
      accountScope,
      page,
      pageSize
    })
      .then((res) => {
        setLeaderboard({
          items: res.items || [],
          totalCount: res.total_count || 0,
          totalPages: res.total_pages || 1,
          rankingView: res.ranking_view || rankingView,
          methodologyVersion: res.methodology_version || "1.1",
        });
        setLoading(false);
      })
      .catch((err) => {
        console.error("Failed to load leaderboard:", err);
        setLoading(false);
      });
  }, [selectedCategory, selectedYear, selectedMunicipality, selectedCurrency, rankingView, accountScope, page]);

  // Client-side quick search filter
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
    setRankingView("latest_available");
    setAccountScope("entity");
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

  const hasActiveFilters =
    selectedCategory !== "all" ||
    selectedYear !== "" ||
    selectedMunicipality !== "all" ||
    selectedCurrency !== "all" ||
    rankingView !== "latest_available" ||
    accountScope !== "entity" ||
    searchQuery !== "";

  // Whether to show 3-column layout (leaderboard view only)
  const showThreeCol = activeView === "leaderboard";

  return (
    <div className="app-wrapper">
      {/* Compact Sticky Header */}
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
        onOpenAdvertise={handleOpenAdvertise}
      />

      {/* Stats Ribbon (Shown on secondary single-column views, not on discovery homepage) */}
      {!showThreeCol && activeView !== "companies" && (
        <StatsBar stats={stats} onSelectCompany={(org) => setSelectedOrg(org)} />
      )}

      {/* ── 1. COMPANIES DISCOVERY HOMEPAGE (TrustMRR & Outbid clean discovery) ── */}
      {activeView === "companies" ? (
        <main className="main-discovery-container" role="main">
          <CompanyDiscoveryHome
            onSelectCompany={(org) => setSelectedOrg(org)}
            onNavigateLeaderboard={() => setActiveView("leaderboard")}
            onNavigateRecentFilings={() => setActiveView("recent_filings")}
            onNavigateSectors={() => setActiveView("categories")}
            categories={categories}
            years={years}
            municipalities={municipalities}
            selectedCategory={selectedCategory}
            onSelectCategory={(cat) => { setSelectedCategory(cat); setPage(1); }}
            selectedYear={selectedYear}
            onSelectYear={(y) => { setSelectedYear(y); setPage(1); }}
            selectedMunicipality={selectedMunicipality}
            onSelectMunicipality={(m) => { setSelectedMunicipality(m); setPage(1); }}
            rankingView={rankingView}
            onSelectRankingView={(v) => { setRankingView(v); setPage(1); }}
            onResetFilters={resetFilters}
          />
        </main>
      ) : showThreeCol ? (
        <>
        <div className="three-col-layout">
          {/* LEFT AD COLUMN */}
          <SideAdColumn
            side="left"
            sticky
            modalOpen={advertiseModalOpen}
            onOpenAdvertise={handleOpenAdvertise}
          />

          {/* CENTER CONTENT */}
          <main className="three-col-center" role="main">

            {/* 2. Compact Statistics Ribbon */}
            <StatsBar
              stats={stats}
              onSelectCompany={(org) => setSelectedOrg(org)}
            />

            {/* 3. Company Performance Flow Ticker */}
            <PerformanceFlow
              items={leaderboard.items}
              onSelectCompany={(org) => setSelectedOrg(org)}
            />

            {/* 4. Directory Discovery Cards (Recently Filed & Top Ranked) */}
            {leaderboard.items.length > 0 && (
              <FeaturedCompanyCards
                items={leaderboard.items}
                onSelectCompany={(org) => setSelectedOrg(org)}
              />
            )}

            {/* 5. Main Revenue Leaderboard (Controls, Filters & Leaderboard Table) */}
            <LeaderboardShell
              items={displayedItems}
              loading={loading}
              page={page}
              totalPages={leaderboard.totalPages}
              totalCount={leaderboard.totalCount}
              onPageChange={(newPage) => setPage(newPage)}
              onSelectCompany={(org) => setSelectedOrg(org)}
              searchQuery={searchQuery}
              onSearchChange={(q) => setSearchQuery(q)}
              selectedCategory={selectedCategory}
              onCategoryChange={(cat) => { setSelectedCategory(cat); setPage(1); }}
              categories={categories}
              selectedYear={selectedYear}
              onYearChange={(y) => { setSelectedYear(y); setPage(1); }}
              years={years}
              selectedMunicipality={selectedMunicipality}
              onMunicipalityChange={(m) => { setSelectedMunicipality(m); setPage(1); }}
              municipalities={municipalities}
              selectedCurrency={selectedCurrency}
              onCurrencyChange={(curr) => { setSelectedCurrency(curr); setPage(1); }}
              rankingView={rankingView}
              onRankingViewChange={(v) => { setRankingView(v); setPage(1); }}
              accountScope={accountScope}
              onAccountScopeChange={(s) => { setAccountScope(s); setPage(1); }}
              onResetFilters={resetFilters}
              hasActiveFilters={hasActiveFilters}
              onSelectView={(v) => setActiveView(v)}
            />

            {/* Mobile Sponsored Strip (visible only on small screens) */}
            <MobileAdStrip />
          </main>

          {/* RIGHT AD COLUMN */}
          <SideAdColumn
            side="right"
            sticky
            modalOpen={advertiseModalOpen}
            onOpenAdvertise={handleOpenAdvertise}
          />
        </div>

        {/* ── LOWER CONTENT: Map & Discovery Sections (Full Container Width) ── */}
        <div className="lower-content-container">
          {/* 6. Dedicated National Norway Map Section */}
          {page === 1 && !loading && leaderboard.items.length > 0 && (
            <div className="map-section-card" id="map-section">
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
        </>
      ) : (
        /* ── OTHER VIEWS: single-column layout ───────────────────────────── */
        <main className="main-content">
          {/* Financial Insights & Statutory Analytics (Phase 7) */}
          {activeView === "live" && (
            <div style={{ display: "flex", flexDirection: "column", gap: "2rem" }}>
              <FinancialInsightsView
                onSelectCompany={(org) => setSelectedOrg(org)}
                onNavigateLeaderboard={() => setActiveView("leaderboard")}
              />
              <div style={{ marginTop: "1rem" }}>
                <div style={{ marginBottom: "1rem" }}>
                  <h3 style={{ fontSize: "1rem", fontWeight: 700, color: "var(--text-primary)", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                    <Activity size={15} color="var(--accent-emerald)" />
                    Statutory Registry Daily Activity Feed
                  </h3>
                </div>
                <DailyAnalytics />
              </div>
            </div>
          )}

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

          {activeView === "categories" && (
            <CategoryGrid
              categories={categories}
              onSelectCategory={handleSelectCategoryFromGrid}
            />
          )}

          {activeView === "recent_filings" && (
            <div>
              <div style={{ marginBottom: "1.25rem" }}>
                <h2 style={{ fontSize: "1.25rem", fontWeight: 800, color: "var(--text-primary)", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <Clock size={18} color="var(--accent-emerald)" />
                  Recently Filed Statutory Accounts
                </h2>
                <p style={{ fontSize: "0.82rem", color: "var(--text-muted)", marginTop: "2px" }}>
                  Annual accounts submitted directly to Brønnøysundregistrene (Regnskapsregisteret) in real-time.
                </p>
              </div>
              <StatutoryRegistryFeed
                items={leaderboard.items}
                onSelectCompany={(org) => setSelectedOrg(org)}
              />
              <div style={{ marginTop: "1.5rem" }}>
                <div style={{ fontSize: "0.88rem", fontWeight: 700, color: "var(--text-primary)", marginBottom: "0.75rem" }}>
                  Active Annual Account Submissions ({leaderboard.totalCount} total)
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

          {activeView === "methodology" && <MethodologyView />}

          {activeView === "upload" && (
            <UploadPage
              onNavigateLeaderboard={() => setActiveView("leaderboard")}
              onSelectCompany={(org) => setSelectedOrg(org)}
              onOpenAdvertise={handleOpenAdvertise}
            />
          )}

          {activeView === "about" && (
            <AboutView
              onNavigateLeaderboard={() => setActiveView("leaderboard")}
              onNavigateUpload={() => setActiveView("upload")}
              onAskAI={openAIWithQuestion}
            />
          )}
        </main>
      )}

      {/* Footer */}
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
                <li><button onClick={() => handleOpenAdvertise("create")}>Advertise with Us</button></li>
                <li><button onClick={() => handleOpenAdvertise("manage")}>Advertiser Dashboard</button></li>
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

      {/* Floating AI Button (Redesigned: ✨ AI, compact, modern, fixed bottom-right) */}
      {!aiOpen && (
        <button
          className="ai-floating-button"
          onClick={() => setAiOpen(true)}
          aria-label="Open AI assistant"
          id="floating-ai-trigger"
        >
          <Sparkles size={14} className="ai-btn-sparkle" aria-hidden="true" />
          <span>AI</span>
        </button>
      )}

      {/* AI Assistant Floating Card */}
      <AIChat
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        selectedOrg={selectedOrg}
        companyName={leaderboard.items.find((c) => c.org_number === selectedOrg)?.name}
        onSelectCompany={(org) => setSelectedOrg(org)}
        onNavigate={(view) => { setActiveView(view); setAiOpen(false); }}
        initialQuestion={aiInitialQuestion}
      />

      {/* Company Profile Drawer */}
      {selectedOrg && (
        <CompanyModal
          orgNumber={selectedOrg}
          onClose={() => setSelectedOrg(null)}
        />
      )}

      {/* Auth Modal */}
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

      {/* Advertise Modal — Full Suite */}
      <AdvertiseModal
        isOpen={advertiseModalOpen}
        onClose={() => setAdvertiseModalOpen(false)}
        initialTab={advertiseModalTab}
      />
    </div>
  );
}
