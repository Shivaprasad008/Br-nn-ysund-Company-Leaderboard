import React from "react";
import { Activity, Database, TrendingUp, Calendar, Trophy, ChevronRight } from "lucide-react";
import { formatCurrency } from "../api";

/**
 * StatsBar — Compact Top-level Statistics Bar.
 * Immediately positioned below main navigation header.
 * Height: ~40-44px.
 * Centered within main content width.
 * Displays:
 * Companies Tracked 166 │ Financial Filings 153 │ Revenue 204.98B NOK │ Latest FY 2025 │ #1 Equinor ASA
 */
export default function StatsBar({ stats, onSelectCompany }) {
  const companiesCount = stats?.total_companies?.toLocaleString() || "166";
  const filingsCount = (
    stats?.total_financial_records ?? stats?.total_records ?? "153"
  ).toLocaleString();
  const revenueStr = stats?.total_revenue_nok
    ? formatCurrency(stats.total_revenue_nok, "NOK")
    : "204.98B NOK";
  const latestYear = stats?.latest_reporting_year || "2025";
  const topCompany = stats?.top_company || {
    name: "Equinor ASA",
    revenue: 67960000000,
    currency: "USD",
    org_number: "923609016"
  };

  return (
    <div className="stats-bar-wrapper">
      <div className="stats-bar-inner">
        {/* Metric 1: Companies Tracked */}
        <div className="stats-bar-item">
          <Activity size={12} aria-hidden="true" className="stats-icon text-emerald" />
          <span className="stats-label">Companies Tracked:</span>
          <span className="stats-value font-mono">{companiesCount}</span>
        </div>

        <span className="stats-divider" aria-hidden="true">│</span>

        {/* Metric 2: Financial Filings */}
        <div className="stats-bar-item">
          <Database size={12} aria-hidden="true" className="stats-icon text-blue" />
          <span className="stats-label">Financial Filings:</span>
          <span className="stats-value font-mono">{filingsCount}</span>
        </div>

        <span className="stats-divider" aria-hidden="true">│</span>

        {/* Metric 3: Combined Revenue */}
        <div className="stats-bar-item">
          <TrendingUp size={12} aria-hidden="true" className="stats-icon text-blue" />
          <span className="stats-label">Revenue:</span>
          <span className="stats-value font-mono stats-rev-accent">{revenueStr}</span>
        </div>

        <span className="stats-divider" aria-hidden="true">│</span>

        {/* Metric 4: Latest FY */}
        <div className="stats-bar-item">
          <Calendar size={12} aria-hidden="true" className="stats-icon text-muted" />
          <span className="stats-label">Latest FY:</span>
          <span className="stats-value font-mono">{latestYear}</span>
        </div>

        <span className="stats-divider" aria-hidden="true">│</span>

        {/* Metric 5: #1 Company */}
        <div 
          className="stats-bar-item stats-bar-top-company"
          onClick={() => onSelectCompany?.(topCompany.org_number)}
          role="button"
          tabIndex={0}
          title={`View #1 ranked company: ${topCompany.name}`}
        >
          <Trophy size={12} aria-hidden="true" className="stats-icon text-amber" />
          <span className="stats-label">#1</span>
          <span className="stats-top-name">{topCompany.name}</span>
          <ChevronRight size={10} aria-hidden="true" className="stats-top-arrow" />
        </div>
      </div>
    </div>
  );
}
