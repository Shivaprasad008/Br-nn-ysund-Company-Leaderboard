import React, { useState, useCallback, useMemo } from "react";
import { formatCurrency } from "@/api";
import { MapPin, ChevronRight } from "lucide-react";
import CompanyIdentity, { getCompanyIdentity } from "./CompanyIdentity";
import RevenueMetric from "./RevenueMetric";
import { CompanyFinancialChart } from "@/domains/companies";

function RankPill({ rank }) {
  const formatted = rank < 10 ? `#0${rank}` : `#${rank}`;
  let modifier = "rank-neutral";
  if (rank === 1) modifier = "rank-top1";
  else if (rank === 2) modifier = "rank-top2";
  else if (rank === 3) modifier = "rank-top3";

  return (
    <div className={`intel-rank-badge ${modifier}`} title={`Rank ${formatted}`}>
      <span className="rank-text">{formatted}</span>
    </div>
  );
}

export default function LeaderboardRow({ item, onSelectCompany }) {
  const [expanded, setExpanded] = useState(false);
  const identity = useMemo(
    () => getCompanyIdentity(item.org_number),
    [item.org_number]
  );

  const isProfitable =
    item.operating_profit !== null && item.operating_profit !== undefined
      ? item.operating_profit >= 0
      : null;

  const marginVal =
    item.operating_margin_pct !== null && item.operating_margin_pct !== undefined
      ? Number(item.operating_margin_pct).toFixed(1)
      : null;

  return (
    <div className="intel-row-module-wrap">
      <div
        className="intel-row-module"
        onClick={() => onSelectCompany(item.org_number)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onSelectCompany(item.org_number);
          }
        }}
        title={`Click to view verified financial data for ${item.name}`}
      >
        {/* Left Deterministic Accent Strip */}
        <div
          className="intel-accent-strip"
          style={{ backgroundColor: identity.hex }}
          aria-hidden="true"
        />

        {/* 1. RANK (#01, #02...) */}
        <div className="intel-col-rank">
          <RankPill rank={item.rank} />
        </div>

        {/* 2. COMPANY IDENTITY (Avatar, Name, Org.nr, Form) */}
        <CompanyIdentity
          name={item.name}
          orgNumber={item.org_number}
          orgFormCode={item.org_form_code}
        />

        {/* 3. ENTITY FORM / LEGAL STRUCTURE */}
        <div className="intel-col-entity">
          <span className="intel-entity-pill" title={item.org_form_name || item.org_form_code || "Aksjeselskap"}>
            {item.org_form_code ? item.org_form_code : "AS"}
          </span>
          <span className="intel-entity-type">
            {item.org_form_code === "ASA" ? "Public Corp" : "Private Entity"}
          </span>
        </div>

        {/* 4. SECTOR & LOCATION */}
        <div className="intel-col-meta">
          <div className="intel-sector-text" title={item.category_name || "Enterprise"}>
            {item.category_name || "Enterprise"}
          </div>
          <div className="intel-location-text" title={item.city || item.municipality || "Norge"}>
            <MapPin size={9} aria-hidden="true" />
            <span>{(item.city || item.municipality || "NORGE").toUpperCase()}</span>
          </div>
        </div>

        {/* 5. ANNUAL REVENUE */}
        <RevenueMetric
          revenue={item.revenue}
          revenueNok={item.revenue_nok}
          currency={item.currency}
          financialYear={item.financial_year}
        />

        {/* 6. GROWTH / MARGIN */}
        <div className="intel-col-growth">
          {item.growth_pct !== null && item.growth_pct !== undefined ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
              <span className={`intel-margin-pill ${item.growth_pct >= 0 ? "pos" : "neg"}`}>
                {item.growth_pct >= 0 ? "+" : ""}{item.growth_pct}%
              </span>
              <span style={{ fontSize: "0.62rem", color: "var(--text-muted)", marginTop: "1px", fontFamily: "var(--font-mono)" }}>YoY</span>
            </div>
          ) : marginVal !== null ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
              <span className={`intel-margin-pill ${isProfitable ? "pos" : "neg"}`}>
                {isProfitable ? "+" : ""}{marginVal}%
              </span>
              <span style={{ fontSize: "0.62rem", color: "var(--text-muted)", marginTop: "1px", fontFamily: "var(--font-mono)" }}>Margin</span>
            </div>
          ) : (
            <span className="intel-empty-val">—</span>
          )}
        </div>

        {/* 7. EMPLOYEES */}
        <div className="intel-col-employees font-mono">
          <span className="intel-emp-count">
            {item.employee_count ? item.employee_count.toLocaleString() : "—"}
          </span>
        </div>

        {/* 8. ACTION & INLINE EXPAND TOGGLE */}
        <div className="intel-col-action">
          <button
            type="button"
            className={`intel-expand-toggle-btn ${expanded ? "active" : ""}`}
            onClick={(e) => {
              e.stopPropagation();
              setExpanded((x) => !x);
            }}
            title={expanded ? "Collapse financial chart" : `Expand financial chart for ${item.name}`}
            aria-label={`Toggle financial performance chart for ${item.name}`}
          >
            <ChevronRight size={14} className={`intel-row-arrow ${expanded ? "expanded" : ""}`} />
          </button>
        </div>
      </div>

      {/* Optional Expandable Financial History Section */}
      {expanded && (
        <div className="intel-row-expanded-chart">
          <CompanyFinancialChart
            orgNumber={item.org_number}
            companyName={item.name}
            compact={false}
            hideKpis={false}
            company={item}
          />
        </div>
      )}
    </div>
  );
}

