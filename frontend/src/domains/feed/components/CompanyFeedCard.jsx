import React, { useState, useMemo } from "react";
import { formatCurrency } from "@/api";
import {
  ShieldCheck, MapPin, ChevronRight, BarChart2,
  ExternalLink, Sparkles, TrendingUp, TrendingDown,
  Building2, Users, Layers, Map, Copy, Check
} from "lucide-react";
import { getCompanyIdentity } from "@/domains/leaderboard/components/CompanyIdentity";
import { CompanyFinancialChart } from "@/domains/companies";

export default function CompanyFeedCard({
  item,
  onSelectCompany,
  onAskAI,
}) {
  const [expandedChart, setExpandedChart] = useState(false);
  const [copiedOrg, setCopiedOrg] = useState(false);

  const identity = useMemo(() => getCompanyIdentity(item.org_number), [item.org_number]);

  const initials = useMemo(() => {
    if (!item.name) return "NO";
    return item.name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join("")
      .toUpperCase();
  }, [item.name]);

  const isForeign = item.currency && item.currency !== "NOK" && item.revenue_nok;
  const isProfitable = (item.operating_profit ?? 0) >= 0;
  const marginVal = item.operating_margin_pct != null ? Number(item.operating_margin_pct).toFixed(1) : null;

  const handleCopy = (e) => {
    e.stopPropagation();
    navigator.clipboard.writeText(item.org_number);
    setCopiedOrg(true);
    setTimeout(() => setCopiedOrg(false), 1500);
  };

  return (
    <article className="linkedin-card linkedin-feed-card" aria-label={`Enterprise record: ${item.name}`}>
      {/* 1. Header (Author / Enterprise Identity) */}
      <div className="linkedin-feed-header">
        <div
          className="linkedin-feed-avatar"
          style={{ backgroundColor: identity.hex }}
          onClick={() => onSelectCompany(item.org_number)}
          role="button"
          tabIndex={0}
        >
          <span>{initials}</span>
        </div>

        <div className="linkedin-feed-entity-info">
          <div className="linkedin-feed-name-row">
            <span
              className="linkedin-feed-company-name"
              onClick={() => onSelectCompany(item.org_number)}
              role="button"
              tabIndex={0}
            >
              {item.name}
            </span>
            <ShieldCheck size={14} className="linkedin-verified-shield" title="Verified in Brønnøysundregistrene" />
            <span className="linkedin-form-chip">{item.org_form_code || "AS"}</span>
          </div>

          <div className="linkedin-feed-submeta">
            <span>Org.nr {item.org_number}</span>
            <button
              type="button"
              className="linkedin-feed-copy-btn"
              onClick={handleCopy}
              title="Copy Org.nr"
            >
              {copiedOrg ? <Check size={10} color="#16A34A" /> : <Copy size={10} />}
            </button>
            <span className="sep">·</span>
            <span>{item.city || item.municipality || "Norway"}</span>
            <span className="sep">·</span>
            <span className="category-tag">{item.category_name || "Enterprise"}</span>
          </div>

          <div className="linkedin-feed-timestamp">
            <span>Statutory annual accounts audited</span>
            <span className="sep">·</span>
            <span className="fy-tag">FY {item.financial_year || "2025"}</span>
            <span className="sep">·</span>
            <span>Regnskapsregisteret</span>
          </div>
        </div>

        {/* Canonical Rank Pill */}
        <div className="linkedin-feed-rank-col">
          <div className={`linkedin-rank-pill ${item.rank <= 3 ? `top-${item.rank}` : "neutral"}`}>
            <span>#{item.rank < 10 ? `0${item.rank}` : item.rank}</span>
          </div>
          <span className="linkedin-rank-scope">in Norway</span>
        </div>
      </div>

      {/* 2. Main Financial Content Block */}
      <div className="linkedin-feed-body">
        <div className="linkedin-feed-metrics-grid">
          {/* Revenue */}
          <div className="linkedin-metric-box metric-revenue">
            <span className="metric-box-label">OPERATING REVENUE</span>
            <div className="metric-box-val font-mono">
              {isForeign
                ? formatCurrency(item.revenue_nok, "NOK")
                : formatCurrency(item.revenue, item.currency || "NOK")}
            </div>
            {isForeign && (
              <span className="metric-box-orig" title="Original foreign-currency filing converted via Norges Bank period-average rate">
                orig. {formatCurrency(item.revenue, item.currency)}
              </span>
            )}
          </div>

          {/* Growth / Operating Margin */}
          <div className="linkedin-metric-box metric-growth">
            <span className="metric-box-label">GROWTH & MARGIN</span>
            <div className="metric-growth-val font-mono">
              {item.growth_pct != null ? (
                <span className={`growth-pill ${item.growth_pct >= 0 ? "pos" : "neg"}`}>
                  {item.growth_pct >= 0 ? "↗ +" : "↘ "}{item.growth_pct}% YoY
                </span>
              ) : marginVal != null ? (
                <span className={`growth-pill ${isProfitable ? "pos" : "neg"}`}>
                  {isProfitable ? "+" : ""}{marginVal}% margin
                </span>
              ) : (
                <span className="text-muted">—</span>
              )}
            </div>
            {item.operating_profit != null && (
              <span className="metric-sub-profit font-mono">
                Op. Result: {formatCurrency(item.operating_profit, item.currency || "NOK")}
              </span>
            )}
          </div>

          {/* Workforce */}
          <div className="linkedin-metric-box metric-staff">
            <span className="metric-box-label">REGISTERED STAFF</span>
            <div className="metric-staff-val font-mono">
              {item.employee_count ? item.employee_count.toLocaleString() : "—"}
            </div>
            <span className="metric-sub-scope">{item.account_type === "KONSERN" ? "Group Scope" : "Legal Entity"}</span>
          </div>
        </div>
      </div>

      {/* 3. Social / Intelligence Action Bar (Matching LinkedIn Like/Comment/Share/Send) */}
      <div className="linkedin-feed-action-bar">
        <button
          type="button"
          className="linkedin-feed-action-btn action-view"
          onClick={() => onSelectCompany(item.org_number)}
          title="Open complete verified company profile"
        >
          <Building2 size={14} />
          <span>View Profile</span>
        </button>

        <button
          type="button"
          className={`linkedin-feed-action-btn action-chart ${expandedChart ? "active" : ""}`}
          onClick={() => setExpandedChart((v) => !v)}
          title="Toggle annual financial performance chart"
        >
          <BarChart2 size={14} />
          <span>{expandedChart ? "Hide Chart" : "Financial Chart"}</span>
        </button>

        <a
          href={`https://data.brreg.no/enhetsregisteret/api/enheter/${item.org_number}`}
          target="_blank"
          rel="noopener noreferrer"
          className="linkedin-feed-action-btn action-brreg"
          title="Official Enhetsregisteret API record"
        >
          <ExternalLink size={13} />
          <span>BRREG Source</span>
        </a>

        <button
          type="button"
          className="linkedin-feed-action-btn action-ai"
          onClick={() => onAskAI?.(`Summarize the financial standing and rank of ${item.name} (${item.org_number})`)}
          title="Analyze this company with grounded AI"
        >
          <Sparkles size={13} />
          <span>Ask AI</span>
        </button>
      </div>

      {/* 4. Expandable Financial Performance Chart */}
      {expandedChart && (
        <div className="linkedin-feed-expanded-chart">
          <CompanyFinancialChart
            orgNumber={item.org_number}
            companyName={item.name}
            compact={false}
            hideKpis={false}
            company={item}
          />
        </div>
      )}
    </article>
  );
}
