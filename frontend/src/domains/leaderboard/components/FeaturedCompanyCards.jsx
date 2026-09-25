import React from "react";
import { TrendingUp, TrendingDown, ArrowUpRight, Award } from "lucide-react";
import { formatCurrency } from "@/api";
import { CompanySparkline } from "@/domains/companies";

const PASTEL_THEMES = [
  { id: "amber",   badgeClass: "pastel-amber",   accent: "#d97706" },
  { id: "cyan",    badgeClass: "pastel-cyan",    accent: "#0284c7" },
  { id: "emerald", badgeClass: "pastel-emerald", accent: "#16a34a" },
  { id: "purple",  badgeClass: "pastel-purple",  accent: "#7c3aed" },
  { id: "rose",    badgeClass: "pastel-rose",    accent: "#e11d48" },
];

export default function FeaturedCompanyCards({ items = [], onSelectCompany }) {
  if (!items || items.length === 0) return null;

  // Take top 5 featured items with revenue
  const featured = items.slice(0, 5);

  const getInitials = (name) => {
    if (!name) return "NO";
    const parts = name.split(" ").filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  return (
    <section className="featured-cards-section">
      <div className="featured-cards-header">
        <div className="featured-title-group">
          <span className="featured-indicator-dot" />
          <h2 className="featured-heading">Recently Filed & Top Ranked</h2>
          <span className="featured-sub">Verified statutory performance from latest annual accounts</span>
        </div>
        <span className="featured-scroll-hint">Click any card to inspect full records</span>
      </div>

      <div className="featured-cards-grid">
        {featured.map((company, index) => {
          const theme = PASTEL_THEMES[index % PASTEL_THEMES.length];
          const initials = getInitials(company.name);
          const isProfitable = (company.operating_profit ?? 0) >= 0;

          return (
            <div
              key={company.org_number}
              className={`featured-card ${theme.badgeClass}`}
              onClick={() => onSelectCompany(company.org_number)}
              tabIndex={0}
              role="button"
              aria-label={`View financial profile for ${company.name}`}
            >
              {/* Card Header: Initials + Name + Rank Badge */}
              <div className="featured-card-top">
                <div className="featured-avatar">{initials}</div>
                <div className="featured-name-block">
                  <div className="featured-name" title={company.name}>
                    {company.name}
                  </div>
                  <div className="featured-sector">{company.category_name || "Enterprise"}</div>
                </div>
                <div className="featured-rank-badge">
                  #{company.rank || index + 1}
                </div>
              </div>

              {/* Metrics Grid */}
              <div className="featured-metrics-row">
                <div className="featured-metric-item">
                  <span className="featured-metric-label">Revenue</span>
                  <span className="featured-metric-val">
                    {company.revenue != null ? formatCurrency(company.revenue, company.currency) : "—"}
                  </span>
                </div>

                <div className="featured-metric-item">
                  <span className="featured-metric-label">Performance</span>
                  <span className={`featured-metric-val ${isProfitable ? "text-profit" : "text-loss"}`}>
                    {company.operating_profit != null ? (
                      isProfitable ? "+Profit" : "Loss"
                    ) : "Reported"}
                  </span>
                </div>

                <div className="featured-metric-item text-right">
                  <span className="featured-metric-label">FY Year</span>
                  <span className="featured-metric-val font-mono">
                    {company.financial_year || "2025"}
                  </span>
                </div>
              </div>

              {/* Sparkline & Action Link */}
              <div className="featured-card-bottom">
                <div className="featured-sparkline-wrap">
                  <CompanySparkline orgNumber={company.org_number} height={26} strokeWidth={1.8} />
                </div>
                <span className="featured-explore-link">
                  <ArrowUpRight size={13} />
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
