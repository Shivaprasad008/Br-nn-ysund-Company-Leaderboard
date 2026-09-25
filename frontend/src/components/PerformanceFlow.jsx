import React, { useState, useRef } from "react";
import { Play, Pause, ChevronLeft, ChevronRight } from "lucide-react";
import { formatCurrency } from "../api";

const ENTERPRISE_PALETTE = [
  { bg: "rgba(37, 99, 235, 0.10)", color: "#2563EB", border: "rgba(37, 99, 235, 0.22)" },
  { bg: "rgba(124, 58, 237, 0.10)", color: "#7C3AED", border: "rgba(124, 58, 237, 0.22)" },
  { bg: "rgba(5, 150, 105, 0.10)", color: "#059669", border: "rgba(5, 150, 105, 0.22)" },
  { bg: "rgba(217, 119, 6, 0.10)", color: "#D97706", border: "rgba(217, 119, 6, 0.22)" },
  { bg: "rgba(13, 148, 136, 0.10)", color: "#0D9488", border: "rgba(13, 148, 136, 0.22)" },
  { bg: "rgba(79, 70, 229, 0.10)", color: "#4F46E5", border: "rgba(79, 70, 229, 0.22)" },
  { bg: "rgba(8, 145, 178, 0.10)", color: "#0891B2", border: "rgba(8, 145, 178, 0.22)" },
  { bg: "rgba(219, 39, 119, 0.10)", color: "#DB2777", border: "rgba(219, 39, 119, 0.22)" },
  { bg: "rgba(234, 88, 12, 0.10)", color: "#EA580C", border: "rgba(234, 88, 12, 0.22)" },
  { bg: "rgba(100, 116, 139, 0.10)", color: "#64748B", border: "rgba(100, 116, 139, 0.22)" },
];

function getCompanyColor(str) {
  if (!str) return ENTERPRISE_PALETTE[0];
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return ENTERPRISE_PALETTE[Math.abs(hash) % ENTERPRISE_PALETTE.length];
}

function getInitials(name) {
  if (!name) return "NO";
  const parts = name.split(" ").filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

/**
 * PerformanceFlow — Compact Live Market-Style Company Financial Ticker.
 * Total Height: ~74-84px
 * Continuous smooth horizontal loop with hover pause and profile navigation.
 */
export default function PerformanceFlow({ items = [], onSelectCompany }) {
  const [isPaused, setIsPaused] = useState(false);
  const scrollWrapRef = useRef(null);

  if (!items || items.length === 0) return null;

  // Filter top companies that have verified revenue data
  const flowItems = items.slice(0, 16).filter((i) => i.revenue);
  if (flowItems.length === 0) return null;

  // Seamless duplication for infinite marquee flow
  const loopItems = [...flowItems, ...flowItems];

  const handleManualScroll = (direction) => {
    if (!scrollWrapRef.current) return;
    const delta = direction === "left" ? -240 : 240;
    scrollWrapRef.current.scrollBy({ left: delta, behavior: "smooth" });
  };

  return (
    <section className="perf-flow-section" aria-label="Company Performance Flow">
      {/* 1. Compact Single-Line Header */}
      <div className="perf-flow-header">
        <div className="perf-flow-title-group">
          <span className="perf-live-dot" aria-hidden="true" />
          <span className="perf-flow-heading">COMPANY PERFORMANCE FLOW</span>
          <span className="perf-flow-sub">Statutory accounts submitted to Brønnøysundregistrene</span>
        </div>

        <div className="perf-flow-controls">
          {/* Micro Pause / Resume Toggle */}
          <button
            type="button"
            className={`perf-ctrl-pill ${isPaused ? "active" : ""}`}
            onClick={() => setIsPaused((p) => !p)}
            title={isPaused ? "Resume continuous ticker" : "Pause continuous ticker"}
            aria-label={isPaused ? "Resume continuous ticker" : "Pause continuous ticker"}
          >
            {isPaused ? <Play size={9} /> : <Pause size={9} />}
            <span>{isPaused ? "Paused" : "Live"}</span>
          </button>

          {/* Micro manual scroll nudge buttons */}
          <button
            type="button"
            className="perf-ctrl-btn"
            onClick={() => handleManualScroll("left")}
            aria-label="Scroll left"
            title="Scroll left"
          >
            <ChevronLeft size={11} />
          </button>
          <button
            type="button"
            className="perf-ctrl-btn"
            onClick={() => handleManualScroll("right")}
            aria-label="Scroll right"
            title="Scroll right"
          >
            <ChevronRight size={11} />
          </button>
        </div>
      </div>

      {/* 2. Continuous Horizontal Live Ticker Strip */}
      <div className="perf-flow-container" ref={scrollWrapRef}>
        <div className={`perf-flow-track ${isPaused ? "paused" : ""}`}>
          {loopItems.map((company, index) => {
            const rawRank = company.rank || (index % flowItems.length) + 1;
            const rankFormatted = rawRank < 10 ? `#0${rawRank}` : `#${rawRank}`;
            const initials = getInitials(company.name);
            const color = getCompanyColor(company.org_number || company.name);
            const hasProfit = company.operating_profit != null;
            const isProfitable = (company.operating_profit ?? 0) >= 0;
            const hasMargin = company.operating_margin_pct != null;
            const isMarginPos = (company.operating_margin_pct ?? 0) >= 0;

            const revFormatted = formatCurrency(company.revenue, company.currency);
            const profitFormatted = hasProfit
              ? formatCurrency(Math.abs(company.operating_profit), company.currency)
              : null;

            return (
              <div
                key={`${company.org_number}-${index}`}
                className="perf-ticker-item"
                onClick={() => onSelectCompany(company.org_number)}
                role="button"
                tabIndex={0}
                title={`${company.name} — Click to view enterprise profile`}
              >
                {/* Row 1: Rank · [Initials] · Name · Revenue */}
                <div className="perf-ticker-row-main">
                  <span className="perf-ticker-rank font-mono">{rankFormatted}</span>
                  <span
                    className="perf-ticker-badge"
                    style={{
                      backgroundColor: color.bg,
                      color: color.color,
                      borderColor: color.border,
                    }}
                  >
                    {initials}
                  </span>
                  <span className="perf-ticker-name" title={company.name}>
                    {company.name}
                  </span>
                  <span className="perf-ticker-rev font-mono">
                    {revFormatted}
                  </span>
                </div>

                {/* Row 2: Fiscal Year · Growth % · Operating Profit */}
                <div className="perf-ticker-row-sub font-mono">
                  <span className="perf-ticker-fy">FY {company.financial_year || "2025"}</span>
                  <span className="perf-ticker-sep">·</span>

                  {hasMargin ? (
                    <span className={`perf-ticker-growth ${isMarginPos ? "pos" : "neg"}`}>
                      {isMarginPos ? "↗ +" : "↘ "}{Math.abs(company.operating_margin_pct)}%
                    </span>
                  ) : (
                    <span className="perf-ticker-growth muted">—</span>
                  )}

                  {hasProfit && (
                    <>
                      <span className="perf-ticker-sep">·</span>
                      <span className={`perf-ticker-profit ${isProfitable ? "pos" : "neg"}`}>
                        {isProfitable ? "+" : "-"}{profitFormatted}
                      </span>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
