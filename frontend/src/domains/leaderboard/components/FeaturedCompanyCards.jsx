import React, { useState, useEffect } from "react";
import { ArrowUpRight, Clock, TrendingUp, Award, FileText } from "lucide-react";
import { formatCurrency } from "@/api";
import { CompanySparkline } from "@/domains/companies";
import { fetchRecentFilings } from "@/domains/leaderboard/api";

const PASTEL_THEMES = [
  { id: "amber",   badgeClass: "pastel-amber",   accent: "#d97706" },
  { id: "cyan",    badgeClass: "pastel-cyan",    accent: "#0284c7" },
  { id: "emerald", badgeClass: "pastel-emerald", accent: "#16a34a" },
  { id: "purple",  badgeClass: "pastel-purple",  accent: "#7c3aed" },
  { id: "rose",    badgeClass: "pastel-rose",    accent: "#e11d48" },
  { id: "blue",    badgeClass: "pastel-blue",    accent: "#2563eb" },
];

function formatCardAmount(val, currency = "NOK") {
  if (val == null) return "—";
  const abs = Math.abs(val);
  const curr = currency === "USD" ? "$" : "";
  const suffixCurr = currency !== "USD" ? ` ${currency}` : "";
  if (abs >= 1e9) {
    return `${curr}${(val / 1e9).toFixed(1).replace(".", ",")}B${suffixCurr}`;
  }
  if (abs >= 1e6) {
    return `${curr}${(val / 1e6).toFixed(1).replace(".", ",")}M${suffixCurr}`;
  }
  return formatCurrency(val, currency);
}

function formatNokAmount(val) {
  if (val == null) return "—";
  const abs = Math.abs(val);
  if (abs >= 1e9) return `${(val / 1e9).toFixed(1).replace(".", ",")}B NOK`;
  if (abs >= 1e6) return `${(val / 1e6).toFixed(1).replace(".", ",")}M NOK`;
  return `${val.toLocaleString("nb-NO")} NOK`;
}

function getInitials(name) {
  if (!name) return "NO";
  const parts = name.split(" ").filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

function formatRelativeDate(dateStr) {
  if (!dateStr) return "—";
  try {
    const d = new Date(dateStr);
    const now = new Date();
    const diffMs = now - d;
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    if (diffDays === 0) return "Today";
    if (diffDays === 1) return "Yesterday";
    if (diffDays < 7) return `${diffDays}d ago`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)}w ago`;
    if (diffDays < 365) return `${Math.floor(diffDays / 30)}mo ago`;
    return `${Math.floor(diffDays / 365)}y ago`;
  } catch {
    return "—";
  }
}

/** Card for a recently-filed company (fetched by filing date) */
function RecentFilingCard({ company, index, onSelectCompany }) {
  const theme = PASTEL_THEMES[index % PASTEL_THEMES.length];
  const initials = getInitials(company.name);
  const displayRevenue = company.revenue_nok != null
    ? formatNokAmount(company.revenue_nok)
    : formatCardAmount(company.revenue, company.currency);
  const isNormalized = company.revenue_nok != null && company.currency !== "NOK";

  return (
    <div
      className={`featured-card ${theme.badgeClass}`}
      onClick={() => onSelectCompany(company.org_number)}
      tabIndex={0}
      role="button"
      aria-label={`View financial profile for ${company.name}`}
      title={`${company.name} (${company.org_number}) — Filed FY${company.financial_year}`}
    >
      <div className="featured-card-top">
        <div className="featured-avatar">{initials}</div>
        <div className="featured-name-block">
          <div className="featured-name" title={company.name}>{company.name}</div>
          <div className="featured-sector" title={company.category_name || "Enterprise"}>
            {company.category_name || "Enterprise"}
          </div>
        </div>
        <div className="featured-filing-badge" title="Filing date">
          <Clock size={10} style={{ marginRight: 3 }} />
          {formatRelativeDate(company.retrieved_at)}
        </div>
      </div>

      <div className="featured-metrics-row">
        <div className="featured-metric-item">
          <span className="featured-metric-label">Revenue</span>
          <span className="featured-metric-val font-mono" title={isNormalized ? `Converted from ${company.currency}` : undefined}>
            {displayRevenue}
            {isNormalized && <span className="featured-nok-badge" title={`Original filing: ${company.currency}`}>({company.currency})</span>}
          </span>
        </div>
        <div className="featured-metric-item">
          <span className="featured-metric-label">FY</span>
          <span className="featured-metric-val font-mono">{company.financial_year}</span>
        </div>
        <div className="featured-metric-item text-right">
          <span className="featured-metric-label">Rank</span>
          <span className="featured-metric-val font-mono">
            {company.rank_overall ? `#${company.rank_overall}` : "—"}
          </span>
        </div>
      </div>

      <div className="featured-card-bottom">
        <span className={`featured-status-chip quality-${company.extraction_status}`}>
          {company.extraction_status}
        </span>
        <span className="featured-explore-link" aria-hidden="true">
          <ArrowUpRight size={12} />
        </span>
      </div>
    </div>
  );
}

/** Card for a top revenue leader (from main leaderboard items) */
function TopLeaderCard({ company, index, onSelectCompany }) {
  const theme = PASTEL_THEMES[index % PASTEL_THEMES.length];
  const initials = getInitials(company.name);

  const displayRevenue = company.revenue_nok != null
    ? formatNokAmount(company.revenue_nok)
    : formatCardAmount(company.revenue, company.currency);
  const isNormalized = company.revenue_nok != null && company.currency !== "NOK";

  const hasProfit = company.operating_profit != null;
  const isProfitable = (company.operating_profit ?? 0) >= 0;
  const profitDisplay = hasProfit
    ? `${isProfitable ? "+" : ""}${formatCardAmount(company.operating_profit, company.currency)}`
    : "—";

  // Rank is always from backend — never fall back to array index
  const rankDisplay = company.rank ? `#${company.rank}` : "—";

  return (
    <div
      className={`featured-card ${theme.badgeClass}`}
      onClick={() => onSelectCompany(company.org_number)}
      tabIndex={0}
      role="button"
      aria-label={`View financial profile for ${company.name}`}
      title={`${company.name} (${company.org_number}) — Click to view profile`}
    >
      <div className="featured-card-top">
        <div className="featured-avatar">{initials}</div>
        <div className="featured-name-block">
          <div className="featured-name" title={company.name}>{company.name}</div>
          <div className="featured-sector" title={company.category_name || "Enterprise"}>
            {company.category_name || "Enterprise"}
          </div>
        </div>
        <div className="featured-rank-badge" title="Canonical revenue rank (NOK-normalized)">
          {rankDisplay}
        </div>
      </div>

      <div className="featured-metrics-row">
        <div className="featured-metric-item">
          <span className="featured-metric-label">Revenue</span>
          <span className="featured-metric-val font-mono" title={isNormalized ? `Converted from ${company.currency} using Norges Bank rate` : undefined}>
            {displayRevenue}
            {isNormalized && <span className="featured-nok-badge" title={`Original filing: ${company.currency}`}>({company.currency})</span>}
          </span>
        </div>
        <div className="featured-metric-item">
          <span className="featured-metric-label">Profit</span>
          <span className={`featured-metric-val font-mono ${isProfitable ? "text-profit" : "text-loss"}`}>
            {profitDisplay}
          </span>
        </div>
        <div className="featured-metric-item text-right">
          <span className="featured-metric-label">FY</span>
          <span className="featured-metric-val font-mono">{company.financial_year || "—"}</span>
        </div>
      </div>

      <div className="featured-card-bottom">
        <div className="featured-sparkline-wrap">
          <CompanySparkline orgNumber={company.org_number} height={18} strokeWidth={1.6} />
        </div>
        <span className="featured-explore-link" aria-hidden="true">
          <ArrowUpRight size={12} />
        </span>
      </div>
    </div>
  );
}

export default function FeaturedCompanyCards({ items = [], onSelectCompany }) {
  const [recentFilings, setRecentFilings] = useState([]);
  const [loadingFilings, setLoadingFilings] = useState(true);

  // Fetch actually-recently-filed companies by filing date from dedicated API
  useEffect(() => {
    setLoadingFilings(true);
    fetchRecentFilings({ pageSize: 6 })
      .then((res) => {
        setRecentFilings(res?.items || []);
        setLoadingFilings(false);
      })
      .catch(() => {
        setRecentFilings([]);
        setLoadingFilings(false);
      });
  }, []);

  if (!items || items.length === 0) return null;

  // Top revenue leaders from the canonical leaderboard (already sorted by backend)
  const topLeaders = items.slice(0, 4);

  return (
    <section className="featured-cards-section" aria-label="Directory Company Cards">
      {/* Row 1: Recently Filed Annual Accounts (ordered by actual filing/retrieval date) */}
      <div className="featured-cards-group">
        <div className="featured-cards-header">
          <div className="featured-title-group">
            <span className="featured-indicator-dot recent" aria-hidden="true" />
            <h2 className="featured-heading">Recently Filed Annual Accounts</h2>
            <span className="featured-sub">
              Ordered by most recent retrieval from Regnskapsregisteret
            </span>
          </div>
          <span className="featured-scroll-hint">Filing date ≠ Revenue rank</span>
        </div>

        <div className="featured-cards-grid">
          {loadingFilings ? (
            Array.from({ length: 4 }).map((_, i) => (
              <div key={`skeleton-${i}`} className="featured-card featured-card-skeleton" />
            ))
          ) : recentFilings.length > 0 ? (
            recentFilings.slice(0, 4).map((company, index) => (
              <RecentFilingCard
                key={`recent-${company.org_number}-${index}`}
                company={company}
                index={index}
                onSelectCompany={onSelectCompany}
              />
            ))
          ) : (
            <div className="featured-empty-state">
              <FileText size={16} />
              <span>No recent filings available</span>
            </div>
          )}
        </div>
      </div>

      {/* Row 2: Top Revenue Leaders (canonical rank from backend) */}
      <div className="featured-cards-group" style={{ marginTop: "1rem" }}>
        <div className="featured-cards-header">
          <div className="featured-title-group">
            <span className="featured-indicator-dot" aria-hidden="true" />
            <h2 className="featured-heading">Top Revenue Leaders</h2>
            <span className="featured-sub">
              Leading Norwegian enterprises by NOK-normalized statutory revenue
            </span>
          </div>
          <span className="featured-scroll-hint">National Top #1–#4</span>
        </div>

        <div className="featured-cards-grid">
          {topLeaders.map((company, index) => (
            <TopLeaderCard
              key={`top-${company.org_number}`}
              company={company}
              index={index}
              onSelectCompany={onSelectCompany}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
