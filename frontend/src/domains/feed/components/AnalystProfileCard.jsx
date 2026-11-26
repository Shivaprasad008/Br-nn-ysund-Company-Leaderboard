import React from "react";
import { ShieldCheck, Building2, Bookmark, FileText, ExternalLink, Award, Eye, Users } from "lucide-react";

export default function AnalystProfileCard({
  currentUser,
  stats,
  onOpenProfile,
  onNavigateView,
}) {
  const name = currentUser?.full_name || "Shiva Prasad Sheri";
  const initials = name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const role = currentUser?.role || "Nordic Corporate Intelligence Specialist";
  const email = currentUser?.email || "shiva@norway-intelligence.no";

  return (
    <div className="linkedin-left-stack" style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
      {/* 1. Profile Identity Card */}
      <div className="linkedin-card linkedin-profile-card">
        {/* Banner Cover Header */}
        <div className="linkedin-profile-banner" />

        {/* Overlapping Avatar */}
        <div className="linkedin-profile-avatar-wrap">
          <div className="linkedin-avatar-circle" onClick={onOpenProfile} role="button" tabIndex={0}>
            <span>{initials}</span>
          </div>
        </div>

        {/* Identity & Headline */}
        <div className="linkedin-profile-details">
          <div className="linkedin-profile-name-row">
            <span className="linkedin-profile-name">{name}</span>
            <ShieldCheck size={14} className="linkedin-verified-shield" title="Verified Enterprise Analyst" />
          </div>
          <p className="linkedin-profile-headline">{role}</p>
          <span className="linkedin-profile-location">Oslo, Norway · Statutory Regnskap</span>
        </div>

        {/* Stats Row */}
        <div className="linkedin-profile-stats">
          <div className="linkedin-stat-row">
            <span className="linkedin-stat-label">Tracked Enterprises</span>
            <span className="linkedin-stat-val font-mono">{stats?.total_companies || 168}</span>
          </div>
          <div className="linkedin-stat-row">
            <span className="linkedin-stat-label">Audited Accounts</span>
            <span className="linkedin-stat-val font-mono">{stats?.total_financial_records || 490}</span>
          </div>
          <div className="linkedin-stat-row">
            <span className="linkedin-stat-label">Analysts Online</span>
            <span className="linkedin-stat-val font-mono text-emerald">{stats?.online_users || 18}</span>
          </div>
        </div>

        {/* Premium / Audit Footer */}
        <div className="linkedin-profile-premium-box">
          <span className="linkedin-premium-caption">Statutory Compliance</span>
          <div className="linkedin-premium-link">
            <Award size={12} className="text-amber" />
            <span>NGAAP Standard v1.1 Active</span>
          </div>
        </div>

        {/* Saved Items */}
        <div className="linkedin-profile-saved" onClick={() => onNavigateView?.("leaderboard")} role="button" tabIndex={0}>
          <Bookmark size={13} />
          <span>Saved Enterprise Watchlist</span>
        </div>
      </div>

      {/* 2. Statutory Registry Quick Shortcuts Card */}
      <div className="linkedin-card linkedin-shortcuts-card">
        <div className="linkedin-shortcuts-header">
          <span>STATUTORY REGISTRIES</span>
        </div>
        <div className="linkedin-shortcuts-list">
          <a
            href="https://data.brreg.no/regnskapsregisteret"
            target="_blank"
            rel="noopener noreferrer"
            className="linkedin-shortcut-item"
          >
            <FileText size={13} className="text-blue" />
            <div className="linkedin-shortcut-text">
              <span className="shortcut-title">Regnskapsregisteret</span>
              <span className="shortcut-sub">Official annual accounts</span>
            </div>
            <ExternalLink size={10} className="shortcut-ext" />
          </a>

          <a
            href="https://data.brreg.no/enhetsregisteret"
            target="_blank"
            rel="noopener noreferrer"
            className="linkedin-shortcut-item"
          >
            <Building2 size={13} className="text-emerald" />
            <div className="linkedin-shortcut-text">
              <span className="shortcut-title">Enhetsregisteret</span>
              <span className="shortcut-sub">900,000+ entities</span>
            </div>
            <ExternalLink size={10} className="shortcut-ext" />
          </a>

          <a
            href="https://www.norges-bank.no/en/topics/Statistics/exchange_rates/"
            target="_blank"
            rel="noopener noreferrer"
            className="linkedin-shortcut-item"
          >
            <span className="text-purple" style={{ fontSize: "12px", fontWeight: 700 }}>NOK</span>
            <div className="linkedin-shortcut-text">
              <span className="shortcut-title">Norges Bank FX</span>
              <span className="shortcut-sub">USD/EUR period avg</span>
            </div>
            <ExternalLink size={10} className="shortcut-ext" />
          </a>
        </div>
      </div>
    </div>
  );
}
