import React, { useState, useRef, useEffect } from "react";
import {
  Building2,
  Activity,
  LayoutGrid,
  MapPin,
  Upload,
  BookOpen,
  Info,
  Search,
  Sun,
  Moon,
  ShieldCheck,
  User,
  Menu,
  X,
  ChevronDown,
  LogOut
} from "lucide-react";

/* ─── Preserved Platform AI Icon (Used by AIChat & App launcher) ────────── */
export function AINodeIcon({ size = 14, color = "currentColor" }) {
  const s = size;
  return (
    <svg
      width={s}
      height={s}
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <circle cx="4" cy="10" r="2.8" fill={color} opacity="0.9" />
      <circle cx="16" cy="10" r="2.8" fill={color} opacity="0.9" />
      <path
        d="M6.5 9.5 C8.5 4.5 11.5 4.5 13.5 9.5"
        stroke={color}
        strokeWidth="1.6"
        strokeLinecap="round"
        fill="none"
        opacity="0.75"
      />
      <path
        d="M6.5 10.5 C8.5 15.5 11.5 15.5 13.5 10.5"
        stroke={color}
        strokeWidth="1.6"
        strokeLinecap="round"
        fill="none"
        opacity="0.55"
      />
    </svg>
  );
}

export default function Navbar({
  activeView,
  setActiveView,
  onSelectCompany: _onSelectCompany,
  stats: _stats,
  onAskAI: _onAskAI,
  dark,
  onToggleTheme,
  currentUser,
  onOpenLogin,
  onOpenRegister,
  onOpenProfile,
  onLogout
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [isCompactViewport, setIsCompactViewport] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth <= 960 : false
  );
  const userMenuRef = useRef(null);

  useEffect(() => {
    const handleResize = () => setIsCompactViewport(window.innerWidth <= 960);
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  /* Click-outside for user dropdown */
  useEffect(() => {
    function handleClickOutside(e) {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setUserDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSearchIconClick = () => {
    if (activeView !== "leaderboard") {
      setActiveView("leaderboard");
    }
    setMobileMenuOpen(false);
    setTimeout(() => {
      const searchInput =
        document.querySelector(".table-search-input") ||
        document.querySelector(".trust-search-input") ||
        document.querySelector("input[type='text']");
      if (searchInput) {
        searchInput.focus();
        searchInput.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }, 100);
  };

  const navItems = [
    {
      view: "leaderboard",
      label: "Companies",
      icon: Building2,
      accent: "blue"
    },
    {
      view: "live",
      label: "Data Updates",
      icon: Activity,
      accent: "green"
    },
    {
      view: "categories",
      label: "Sectors",
      icon: LayoutGrid,
      accent: "orange"
    },
    {
      view: "map",
      label: "Map",
      icon: MapPin,
      accent: "teal"
    },
    {
      view: "upload",
      label: "Upload",
      icon: Upload,
      accent: "violet"
    },
    {
      view: "methodology",
      label: "Methodology",
      icon: BookOpen,
      accent: "purple"
    },
    {
      view: "about",
      label: "About",
      icon: Info,
      accent: "slate"
    }
  ];

  const userInitials = currentUser?.full_name
    ? currentUser.full_name
        .split(" ")
        .map((w) => w[0])
        .join("")
        .slice(0, 2)
        .toUpperCase()
    : "ID";

  return (
    <header className="navbar" role="banner">
      <div className="nav-container">
        {/* LEFT: Compact Platform Branding */}
        <div className="nav-left">
          <div
            className="brand-section"
            onClick={() => {
              setActiveView("leaderboard");
              setMobileMenuOpen(false);
            }}
            role="button"
            tabIndex={0}
            title="Norway Intelligence — Official Leaderboard"
          >
            <div className="brand-logo-box">
              <ShieldCheck size={16} strokeWidth={2.1} className="brand-shield-icon" />
            </div>
            <div className="brand-text-block">
              <div className="brand-title-line">
                <span className="brand-name">Norway Intelligence</span>
                <span className="brand-country-tag">NO</span>
              </div>
              <div className="brand-status-line">
                <span className="brreg-badge">
                  <span className="brreg-dot" />
                  BRREG DATA
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* CENTER: Compact Nav Links + Search Icon beside About */}
        {!isCompactViewport && (
          <nav className="nav-center" aria-label="Main Navigation">
            {navItems.map(({ view, label, icon: IconComponent, accent }) => {
              const isActive = activeView === view;
              return (
                <button
                  key={view}
                  type="button"
                  className={`nav-item-btn ${isActive ? "active" : ""}`}
                  onClick={() => setActiveView(view)}
                >
                  <span className={`nav-icon-box box-${accent}`}>
                    <IconComponent size={13.5} strokeWidth={1.8} />
                  </span>
                  <span className="nav-item-label">{label}</span>
                </button>
              );
            })}

            {/* Standalone Search Icon immediately beside About */}
            <button
              type="button"
              className="nav-search-btn"
              onClick={handleSearchIconClick}
              aria-label="Search Norwegian companies"
              title="Search companies"
            >
              <Search size={15} strokeWidth={1.8} />
            </button>
          </nav>
        )}

        {/* RIGHT: Theme Toggle & Compact Auth */}
        <div className="nav-right">
          {/* Mobile Search Icon */}
          {isCompactViewport && (
            <button
              type="button"
              className="nav-search-btn mobile-search-btn"
              onClick={handleSearchIconClick}
              aria-label="Search Norwegian companies"
              title="Search companies"
            >
              <Search size={15} strokeWidth={1.8} />
            </button>
          )}

          {/* Theme Switcher Button (30-34px) */}
          <button
            type="button"
            className="nav-theme-btn"
            onClick={onToggleTheme}
            aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
            title={dark ? "Switch to light theme" : "Switch to dark theme"}
          >
            {dark ? <Sun size={14} strokeWidth={1.8} /> : <Moon size={14} strokeWidth={1.8} />}
          </button>

          {/* Auth Controls */}
          {currentUser ? (
            <div className="user-menu-container" ref={userMenuRef}>
              <button
                type="button"
                className="user-nav-badge"
                onClick={() => setUserDropdownOpen((o) => !o)}
                aria-expanded={userDropdownOpen}
              >
                <span className="user-nav-avatar">{userInitials}</span>
                <span className="user-nav-name">{currentUser.full_name?.split(" ")[0]}</span>
                <ChevronDown size={11} className={`user-chevron ${userDropdownOpen ? "rotate" : ""}`} />
              </button>

              {userDropdownOpen && (
                <div className="user-dropdown-menu">
                  <div className="user-dropdown-header">
                    <div className="user-dropdown-fullname">{currentUser.full_name}</div>
                    <div className="user-dropdown-email">{currentUser.email}</div>
                    <div className="user-dropdown-role">{currentUser.role || "Enterprise Analyst"}</div>
                  </div>
                  <div className="user-dropdown-divider" />
                  <button
                    type="button"
                    className="user-dropdown-item"
                    onClick={() => {
                      setUserDropdownOpen(false);
                      onOpenProfile();
                    }}
                  >
                    <User size={13} />
                    <span>Account Profile</span>
                  </button>
                  <button
                    type="button"
                    className="user-dropdown-item logout"
                    onClick={() => {
                      setUserDropdownOpen(false);
                      onLogout();
                    }}
                  >
                    <LogOut size={13} />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          ) : !isCompactViewport ? (
            <div className="nav-auth-group">
              <button
                type="button"
                className="nav-signin-btn"
                onClick={onOpenLogin}
              >
                Sign In
              </button>
              <button
                type="button"
                className="nav-register-btn"
                onClick={onOpenRegister}
              >
                Register
              </button>
            </div>
          ) : null}

          {/* Mobile Menu Toggle Button */}
          {isCompactViewport && (
            <button
              type="button"
              className="mobile-menu-toggle"
              onClick={() => setMobileMenuOpen((o) => !o)}
              aria-label="Toggle mobile menu"
            >
              {mobileMenuOpen ? <X size={17} /> : <Menu size={17} />}
            </button>
          )}
        </div>
      </div>

      {/* Mobile Nav Drawer */}
      {isCompactViewport && mobileMenuOpen && (
        <div className="mobile-nav-panel">
          <div className="mobile-nav-links">
            {navItems.map(({ view, label, icon: IconComponent, accent }) => {
              const isActive = activeView === view;
              return (
                <button
                  key={view}
                  type="button"
                  className={`mobile-nav-item-btn ${isActive ? "active" : ""}`}
                  onClick={() => {
                    setActiveView(view);
                    setMobileMenuOpen(false);
                  }}
                >
                  <span className={`nav-icon-box box-${accent}`}>
                    <IconComponent size={14} strokeWidth={1.8} />
                  </span>
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          <div className="mobile-nav-footer">
            {currentUser ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                <div style={{ fontSize: "0.82rem", fontWeight: 700, color: "var(--text-primary)" }}>
                  {currentUser.full_name} ({currentUser.email})
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    onOpenProfile();
                    setMobileMenuOpen(false);
                  }}
                >
                  View Profile
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    onLogout();
                    setMobileMenuOpen(false);
                  }}
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <div style={{ display: "flex", gap: "0.5rem" }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm flex-1"
                  onClick={() => {
                    onOpenLogin();
                    setMobileMenuOpen(false);
                  }}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm flex-1"
                  onClick={() => {
                    onOpenRegister();
                    setMobileMenuOpen(false);
                  }}
                >
                  Register
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
