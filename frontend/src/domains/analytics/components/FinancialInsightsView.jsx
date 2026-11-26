import React, { useState, useEffect } from "react";
import { formatCurrency, fetchPlatformAnalytics } from "@/api";
import {
  BarChart3, PieChart, TrendingUp, Building2, MapPin,
  ShieldCheck, AlertTriangle, Layers, Info, CheckCircle2,
  Users, Activity, ArrowUpRight
} from "lucide-react";

export default function FinancialInsightsView({ onSelectCompany, onNavigateLeaderboard }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    setLoading(false);
    fetchPlatformAnalytics()
      .then((res) => {
        setData(res);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message || "Failed to load financial statistics");
        setLoading(false);
      });
  }, []);

  if (loading) {
    return (
      <div className="intel-terminal-state" style={{ minHeight: "400px" }}>
        <div className="status-dot-pulse" />
        <span>Aggregating statutory financial distributions across official BRREG records…</span>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-8 text-center text-slate-500">
        <AlertTriangle size={24} className="mx-auto mb-2 text-amber-500" />
        <p>{error || "Statistics are temporarily unavailable."}</p>
      </div>
    );
  }

  const {
    disclosures = {},
    revenue_by_industry = [],
    companies_by_municipality = [],
    annual_revenue_trends = [],
    profitability_distribution = [],
    company_size_distribution = [],
  } = data;

  const maxIndustryRev = Math.max(...revenue_by_industry.map((r) => r.total_revenue_nok || 0), 1);
  const maxMuniRev = Math.max(...companies_by_municipality.map((m) => m.total_revenue_nok || 0), 1);

  return (
    <div className="financial-insights-container" style={{ display: "flex", flexDirection: "column", gap: "1.75rem" }}>
      {/* 1. Header with Statutory Disclosures */}
      <div className="insights-header-card" style={{
        background: "var(--surface-primary)",
        border: "1px solid var(--border-color)",
        borderRadius: "12px",
        padding: "1.5rem",
      }}>
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: "1rem" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.25rem" }}>
              <span className="badge-live-pill" style={{
                background: "rgba(37,99,235,0.08)",
                color: "var(--accent-blue)",
                padding: "2px 8px",
                borderRadius: "999px",
                fontSize: "0.72rem",
                fontWeight: 700,
                display: "inline-flex",
                alignItems: "center",
                gap: "4px"
              }}>
                <ShieldCheck size={11} /> OFFICIAL STATUTORY ANALYTICS
              </span>
              <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>
                Methodology v{disclosures.methodology_version || "1.1"}
              </span>
            </div>
            <h2 style={{ fontSize: "1.35rem", fontWeight: 800, color: "var(--text-primary)", margin: "0 0 0.4rem 0" }}>
              Norway Enterprise Financial Intelligence & Sector Analytics
            </h2>
            <p style={{ fontSize: "0.85rem", color: "var(--text-muted)", maxWidth: "800px", margin: 0, lineHeight: 1.5 }}>
              Aggregated solely from verified annual accounts in <strong>Brønnøysundregistrene (Regnskapsregisteret)</strong>.
              All foreign-currency accounts are normalized to NOK via official <strong>Norges Bank</strong> period-average exchange rates.
            </p>
          </div>

          <div style={{ display: "flex", gap: "0.6rem" }}>
            {onNavigateLeaderboard && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={onNavigateLeaderboard}
                style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}
              >
                <span>View Full Leaderboard</span>
                <ArrowUpRight size={13} />
              </button>
            )}
          </div>
        </div>

        {/* Phase 7 Mandatory Disclosures Banner */}
        <div style={{
          marginTop: "1.25rem",
          padding: "0.85rem 1rem",
          background: "rgba(100,116,139,0.04)",
          borderRadius: "8px",
          border: "1px dashed var(--border-color)",
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
          gap: "1rem",
          fontSize: "0.78rem"
        }}>
          <div>
            <span style={{ color: "var(--text-muted)", display: "block" }}>Metric Definition</span>
            <strong style={{ color: "var(--text-primary)" }}>{disclosures.metric || "Operating Revenue (sumDriftsinntekter)"}</strong>
          </div>
          <div>
            <span style={{ color: "var(--text-muted)", display: "block" }}>Accounting Scope</span>
            <strong style={{ color: "var(--text-primary)" }}>{disclosures.account_scope || "Legal Entity (SELSKAP)"}</strong>
            <span style={{ fontSize: "0.7rem", color: "var(--text-muted)", display: "block" }}>No group/subsidiary double-counting</span>
          </div>
          <div>
            <span style={{ color: "var(--text-muted)", display: "block" }}>Currency & Conversion</span>
            <strong style={{ color: "var(--text-primary)" }}>NOK (Norges Bank Period Avg)</strong>
          </div>
          <div>
            <span style={{ color: "var(--text-muted)", display: "block" }}>Coverage & Exclusions</span>
            <strong style={{ color: "var(--text-primary)" }}>
              {disclosures.total_enterprises || 0} enterprises ({disclosures.incomparable_excluded || 0} banks excluded)
            </strong>
          </div>
        </div>
      </div>

      {/* 2. Top Analytics Grid: Industry Turnover & Municipality Distribution */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(440px, 1fr))", gap: "1.5rem" }}>
        {/* Industry Turnover */}
        <div style={{
          background: "var(--surface-primary)",
          border: "1px solid var(--border-color)",
          borderRadius: "12px",
          padding: "1.25rem",
          display: "flex",
          flexDirection: "column",
          gap: "1rem"
        }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <Layers size={16} color="var(--accent-blue)" />
              <h3 style={{ fontSize: "0.95rem", fontWeight: 700, margin: 0, color: "var(--text-primary)" }}>
                Total Revenue by Industry Sector
              </h3>
            </div>
            <span style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>Normalized NOK</span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
            {revenue_by_industry.map((ind) => {
              const pctOfMax = Math.round(((ind.total_revenue_nok || 0) / maxIndustryRev) * 100);
              return (
                <div key={ind.category_id} style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", fontSize: "0.82rem" }}>
                    <span style={{ fontWeight: 600, color: "var(--text-primary)" }}>
                      {ind.category_name}
                      <span style={{ fontSize: "0.72rem", color: "var(--text-muted)", marginLeft: "6px", fontFamily: "var(--font-mono)" }}>
                        ({ind.company_count} firms)
                      </span>
                    </span>
                    <div style={{ display: "flex", gap: "8px", alignItems: "baseline" }}>
                      <span style={{ fontFamily: "var(--font-mono)", fontWeight: 700, color: "var(--text-primary)" }}>
                        {formatCurrency(ind.total_revenue_nok, "NOK")}
                      </span>
                      <span style={{
                        fontSize: "0.7rem",
                        color: ind.avg_margin_pct >= 0 ? "var(--accent-emerald)" : "var(--accent-rose)",
                        fontFamily: "var(--font-mono)"
                      }}>
                        {ind.avg_margin_pct >= 0 ? "+" : ""}{ind.avg_margin_pct}% mg
                      </span>
                    </div>
                  </div>
                  <div style={{ height: "6px", background: "rgba(100,116,139,0.08)", borderRadius: "3px", overflow: "hidden" }}>
                    <div style={{
                      height: "100%",
                      width: `${Math.max(4, pctOfMax)}%`,
                      background: "var(--accent-blue)",
                      borderRadius: "3px",
                      transition: "width 0.4s ease"
                    }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Municipality Distribution */}
        <div style={{
          background: "var(--surface-primary)",
          border: "1px solid var(--border-color)",
          borderRadius: "12px",
          padding: "1.25rem",
          display: "flex",
          flexDirection: "column",
          gap: "1rem"
        }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <MapPin size={16} color="var(--accent-emerald)" />
              <h3 style={{ fontSize: "0.95rem", fontWeight: 700, margin: 0, color: "var(--text-primary)" }}>
                Geographic Concentration by Municipality
              </h3>
            </div>
            <span style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>Top Corporate Hubs</span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
            {companies_by_municipality.map((muni) => {
              const pctOfMax = Math.round(((muni.total_revenue_nok || 0) / maxMuniRev) * 100);
              return (
                <div key={muni.municipality} style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", fontSize: "0.82rem" }}>
                    <span style={{ fontWeight: 600, color: "var(--text-primary)" }}>
                      {muni.municipality.toUpperCase()}
                      <span style={{ fontSize: "0.72rem", color: "var(--text-muted)", marginLeft: "6px", fontFamily: "var(--font-mono)" }}>
                        ({muni.count} firms)
                      </span>
                    </span>
                    <span style={{ fontFamily: "var(--font-mono)", fontWeight: 700, color: "var(--text-primary)" }}>
                      {formatCurrency(muni.total_revenue_nok, "NOK")}
                    </span>
                  </div>
                  <div style={{ height: "6px", background: "rgba(100,116,139,0.08)", borderRadius: "3px", overflow: "hidden" }}>
                    <div style={{
                      height: "100%",
                      width: `${Math.max(4, pctOfMax)}%`,
                      background: "var(--accent-emerald)",
                      borderRadius: "3px",
                      transition: "width 0.4s ease"
                    }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 3. Bottom Grid: Multi-Year Revenue Trends & Profitability Spectrum */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(440px, 1fr))", gap: "1.5rem" }}>
        {/* Multi-Year Trends */}
        <div style={{
          background: "var(--surface-primary)",
          border: "1px solid var(--border-color)",
          borderRadius: "12px",
          padding: "1.25rem",
          display: "flex",
          flexDirection: "column",
          gap: "1rem"
        }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <TrendingUp size={16} color="var(--accent-purple)" />
              <h3 style={{ fontSize: "0.95rem", fontWeight: 700, margin: 0, color: "var(--text-primary)" }}>
                Comparable Multi-Year Revenue Trajectory
              </h3>
            </div>
            <span style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>FY2021 – FY2025</span>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(80px, 1fr))", gap: "0.75rem", marginTop: "0.5rem" }}>
            {annual_revenue_trends.map((tr) => (
              <div key={tr.year} style={{
                background: "rgba(124,58,237,0.04)",
                border: "1px solid rgba(124,58,237,0.15)",
                borderRadius: "8px",
                padding: "0.85rem 0.5rem",
                textAlign: "center"
              }}>
                <div style={{ fontSize: "0.72rem", color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>
                  FY {tr.year}
                </div>
                <div style={{ fontSize: "0.95rem", fontWeight: 800, color: "var(--text-primary)", fontFamily: "var(--font-mono)", margin: "4px 0" }}>
                  {formatCurrency(tr.total_revenue_nok, "NOK")}
                </div>
                <div style={{ fontSize: "0.68rem", color: "var(--text-muted)" }}>
                  {tr.company_count} filings
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Profitability Spectrum */}
        <div style={{
          background: "var(--surface-primary)",
          border: "1px solid var(--border-color)",
          borderRadius: "12px",
          padding: "1.25rem",
          display: "flex",
          flexDirection: "column",
          gap: "1rem"
        }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <BarChart3 size={16} color="var(--accent-amber)" />
              <h3 style={{ fontSize: "0.95rem", fontWeight: 700, margin: 0, color: "var(--text-primary)" }}>
                Operating Margin Distribution
              </h3>
            </div>
            <span style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>Profitability Tiers</span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            {profitability_distribution.map((tier) => (
              <div key={tier.range} style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", fontSize: "0.82rem" }}>
                  <span style={{ fontWeight: 600, color: "var(--text-primary)" }}>{tier.range}</span>
                  <div style={{ display: "flex", gap: "6px", fontFamily: "var(--font-mono)" }}>
                    <span style={{ fontWeight: 700, color: "var(--text-primary)" }}>{tier.count} firms</span>
                    <span style={{ color: "var(--text-muted)" }}>({tier.pct}%)</span>
                  </div>
                </div>
                <div style={{ height: "6px", background: "rgba(100,116,139,0.08)", borderRadius: "3px", overflow: "hidden" }}>
                  <div style={{
                    height: "100%",
                    width: `${Math.max(2, tier.pct)}%`,
                    background: tier.color,
                    borderRadius: "3px"
                  }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 4. Enterprise Size Breakdown */}
      <div style={{
        background: "var(--surface-primary)",
        border: "1px solid var(--border-color)",
        borderRadius: "12px",
        padding: "1.25rem",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "1rem" }}>
          <Users size={16} color="var(--accent-cyan)" />
          <h3 style={{ fontSize: "0.95rem", fontWeight: 700, margin: 0, color: "var(--text-primary)" }}>
            Enterprise Workforce Scale (Staff Headcount Distribution)
          </h3>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "1rem" }}>
          {company_size_distribution.map((tier) => (
            <div key={tier.tier} style={{
              background: "rgba(8,145,178,0.04)",
              border: "1px solid rgba(8,145,178,0.15)",
              borderRadius: "8px",
              padding: "0.85rem",
              textAlign: "center"
            }}>
              <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>{tier.tier}</div>
              <div style={{ fontSize: "1.25rem", fontWeight: 800, color: "var(--text-primary)", fontFamily: "var(--font-mono)", margin: "4px 0" }}>
                {tier.count}
              </div>
              <div style={{ fontSize: "0.68rem", color: "var(--text-muted)" }}>Registered Entities</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
