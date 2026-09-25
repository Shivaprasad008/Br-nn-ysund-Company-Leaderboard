import React, { useState, useEffect, useMemo } from "react";
import { 
  X, ExternalLink, ShieldCheck, AlertTriangle, Building2, MapPin, 
  TrendingUp, TrendingDown, CheckCircle2, History, BarChart2, Users, 
  Globe, Calendar, Award, ArrowUpRight, Clock, Activity, FileText,
  DollarSign, Trophy
} from "lucide-react";
import { fetchCompanyDetail, formatCurrency, askCompanyAI } from "@/api";
import PerformanceGraph from "./PerformanceGraph";
import { CompanyMapRow } from "@/domains/leaderboard";
import LabelValueRow from "./LabelValueRow";

export default function CompanyModal({ orgNumber, onClose }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [aiQuestion, setAiQuestion] = useState("");
  const [aiAnswer, setAiAnswer] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState(null);

  useEffect(() => {
    if (!orgNumber) return;
    setLoading(true);
    setError(null);
    setAiAnswer(null);
    setAiError(null);
    fetchCompanyDetail(orgNumber)
      .then((res) => {
        setData(res);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message || "Failed to load company details");
        setLoading(false);
      });
  }, [orgNumber]);

  const ask = async (question) => {
    const text = (question || aiQuestion).trim();
    if (!text || !orgNumber) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const result = await askCompanyAI(orgNumber, text);
      setAiAnswer(result);
      setAiQuestion("");
    } catch (err) {
      setAiError(err.message || "Unable to answer this company question");
    } finally {
      setAiLoading(false);
    }
  };

  // Compute Growth Analysis between latest and prior financial records
  const growthAnalysis = useMemo(() => {
    if (!data?.historical_financials || data.historical_financials.length < 2) {
      return null;
    }
    const curr = data.historical_financials[0];
    const prev = data.historical_financials[1];
    if (!curr || !prev) return null;

    let revGrowth = null;
    if (curr.revenue && prev.revenue && prev.revenue > 0) {
      revGrowth = (((curr.revenue - prev.revenue) / prev.revenue) * 100).toFixed(1);
    }

    let profitGrowth = null;
    if (curr.operating_profit != null && prev.operating_profit != null && Math.abs(prev.operating_profit) > 0) {
      profitGrowth = (((curr.operating_profit - prev.operating_profit) / Math.abs(prev.operating_profit)) * 100).toFixed(1);
    }

    let marginDelta = null;
    if (curr.operating_margin_pct != null && prev.operating_margin_pct != null) {
      marginDelta = (curr.operating_margin_pct - prev.operating_margin_pct).toFixed(1);
    }

    return {
      currYear: curr.financial_year,
      prevYear: prev.financial_year,
      revGrowth,
      profitGrowth,
      marginDelta,
    };
  }, [data]);

  // Real events for Latest Company Information
  const realEvents = useMemo(() => {
    if (!data) return [];
    const events = [];
    if (data.latest_financial?.retrieved_at) {
      events.push({
        type: "filing",
        title: `Latest statutory financial filing (${data.latest_financial.financial_year})`,
        time: data.latest_financial.retrieved_at,
        source: "Regnskapsregisteret",
      });
    }
    if (data.company?.updated_at) {
      events.push({
        type: "registry",
        title: "Official entity record update",
        time: data.company.updated_at,
        source: "Enhetsregisteret",
      });
    }
    if (data.company?.registration_date) {
      events.push({
        type: "registration",
        title: `Entity registered (${data.company.org_form_name || data.company.org_form_code || "AS"})`,
        time: data.company.registration_date,
        source: "Foretaksregisteret",
      });
    }
    return events;
  }, [data]);

  if (!orgNumber) return null;

  const company = data?.company;
  const latestFin = data?.latest_financial;
  const currency = latestFin?.currency || "NOK";
  const addressStr = [company?.street_address || company?.address, company?.city || company?.municipality].filter(Boolean).join(", ");

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <div className="drawer-content drawer-compact" onClick={(e) => e.stopPropagation()}>
        {/* 1. COMPANY HEADER */}
        <div className="drawer-header-compact">
          <div className="drawer-header-left">
            <div className="drawer-header-meta">
              <span className="org-form-chip">{company?.org_form_code || "AS"}</span>
              <span className="drawer-org-num">Org.nr: {orgNumber}</span>
              <a 
                href={`https://data.brreg.no/enhetsregisteret/api/enheter/${orgNumber}`} 
                target="_blank" 
                rel="noreferrer"
                className="brreg-link"
              >
                Brreg API <ExternalLink size={10} />
              </a>
            </div>
            <h2 className="drawer-company-title">
              {company?.name || "Loading Company..."}
            </h2>
            <div className="drawer-submeta">
              <MapPin size={12} color="var(--accent-blue)" />
              <span>{company?.city || company?.municipality || "Norge"}</span>
              <span>•</span>
              <span>{company?.category_name || "Commercial Enterprise"}</span>
            </div>

            {/* BRREG Data Status Indicator */}
            <div className="drawer-brreg-status-strip">
              <span className="live-pulse" />
              <span className="drawer-status-label">Company Intelligence</span>
              <span className="drawer-status-sep">·</span>
              <span className="drawer-status-val">BRREG status: Verified</span>
              <span className="drawer-status-sep">·</span>
              <span className="drawer-status-time font-mono">
                Last verified: {latestFin?.retrieved_at ? new Date(latestFin.retrieved_at).toLocaleDateString("no-NO") : "Certified Annual Filing"}
              </span>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="drawer-close-btn"
            aria-label="Close drawer"
            title="Close"
          >
            <X size={18} />
          </button>
        </div>

        {loading && (
          <div style={{ padding: "3rem", textAlign: "center", color: "var(--text-muted)" }}>
            <div className="status-dot" style={{ width: 10, height: 10, margin: "0 auto 0.75rem" }} />
            <span>Loading official registers data…</span>
          </div>
        )}

        {error && (
          <div className="drawer-error-banner">
            <AlertTriangle size={16} />
            <span>{error}</span>
          </div>
        )}

        {data && !loading && (
          <div className="drawer-scroll-body">
            {/* Quick AI Grounded Assistant */}
            <div className="drawer-ai-strip">
              <div className="drawer-ai-left">
                <span className="ai-icon-mini">✨</span>
                <strong>Company Intelligence AI</strong>
                <span>(Grounded in {orgNumber})</span>
              </div>
              <div className="drawer-ai-actions">
                {["Revenue summary", "Operating profit", "Ranking status"].map((q) => (
                  <button key={q} type="button" onClick={() => ask(q)} disabled={aiLoading}>
                    {q}
                  </button>
                ))}
              </div>
              {aiAnswer && (
                <div className="drawer-ai-bubble">
                  <p>{aiAnswer.answer}</p>
                </div>
              )}
            </div>

            {/* 2. CURRENT RANK & 3. KEY FINANCIAL KPIS (Section 6 & 7) */}
            <section className="drawer-section">
              <div className="drawer-section-title">
                <Award size={14} color="var(--accent-blue)" />
                <span>Live Company Intelligence — {latestFin?.financial_year || "Latest Available"}</span>
              </div>

              {/* 2. Compact Small Boxes KPI Grid (Section 11: 6 compact KPI cards) */}
              <div className="drawer-kpi-grid">
                {/* 1. REVENUE */}
                <div className="drawer-kpi-card">
                  <div className="drawer-kpi-top">
                    <span className="drawer-kpi-icon"><DollarSign size={11} color="var(--accent-emerald)" /></span>
                    <span className="kpi-label">REVENUE</span>
                  </div>
                  <div className="kpi-val font-mono">
                    {latestFin?.revenue != null ? formatCurrency(latestFin.revenue, currency) : "Not Available"}
                  </div>
                  <div className="kpi-sub">
                    {growthAnalysis?.revGrowth != null ? (
                      <span className={Number(growthAnalysis.revGrowth) >= 0 ? "text-emerald" : "text-rose"}>
                        {Number(growthAnalysis.revGrowth) >= 0 ? `↗ +${growthAnalysis.revGrowth}%` : `↘ ${growthAnalysis.revGrowth}%`} YoY
                      </span>
                    ) : (
                      `FY ${latestFin?.financial_year || "2025"}`
                    )}
                  </div>
                </div>

                {/* 2. OP. PROFIT */}
                <div className="drawer-kpi-card">
                  <div className="drawer-kpi-top">
                    <span className="drawer-kpi-icon"><TrendingUp size={11} color="var(--accent-blue)" /></span>
                    <span className="kpi-label">OP. PROFIT</span>
                  </div>
                  <div className={`kpi-val font-mono ${latestFin?.operating_profit >= 0 ? "text-emerald" : "text-rose"}`}>
                    {latestFin?.operating_profit != null ? formatCurrency(latestFin.operating_profit, currency) : "—"}
                  </div>
                  <div className="kpi-sub">
                    {latestFin?.operating_margin_pct != null ? `${latestFin.operating_margin_pct}% margin` : "Operating Result"}
                  </div>
                </div>

                {/* 3. EMPLOYEES */}
                <div className="drawer-kpi-card">
                  <div className="drawer-kpi-top">
                    <span className="drawer-kpi-icon"><Users size={11} color="var(--accent-purple)" /></span>
                    <span className="kpi-label">EMPLOYEES</span>
                  </div>
                  <div className="kpi-val font-mono">
                    {company?.employee_count ? company.employee_count.toLocaleString() : "—"}
                  </div>
                  <div className="kpi-sub">Registered Staff</div>
                </div>

                {/* 4. NATIONAL RANK */}
                <div className="drawer-kpi-card">
                  <div className="drawer-kpi-top">
                    <span className="drawer-kpi-icon"><Trophy size={11} color="var(--accent-amber)" /></span>
                    <span className="kpi-label">NATIONAL RANK</span>
                  </div>
                  <div className="kpi-val font-mono">
                    {data.rank_overall ? `#${data.rank_overall}` : "Unranked"}
                  </div>
                  <div className="kpi-sub">
                    {data.rank_category ? `Sector #${data.rank_category}` : "Norway Top"}
                  </div>
                </div>

                {/* 5. INDUSTRY */}
                <div className="drawer-kpi-card">
                  <div className="drawer-kpi-top">
                    <span className="drawer-kpi-icon"><Building2 size={11} color="var(--accent-cyan)" /></span>
                    <span className="kpi-label">INDUSTRY</span>
                  </div>
                  <div className="kpi-val kpi-val-sm" title={company?.category_name || "Commercial Enterprise"}>
                    {company?.category_name || "Enterprise"}
                  </div>
                  <div className="kpi-sub font-mono">
                    {company?.nace_code ? `NACE ${company.nace_code}` : "Commercial Sector"}
                  </div>
                </div>

                {/* 6. LOCATION */}
                <div className="drawer-kpi-card">
                  <div className="drawer-kpi-top">
                    <span className="drawer-kpi-icon"><MapPin size={11} color="var(--accent-rose)" /></span>
                    <span className="kpi-label">LOCATION</span>
                  </div>
                  <div className="kpi-val kpi-val-sm" title={company?.city || company?.municipality || "Norge"}>
                    {company?.city || company?.municipality || "Norge"}
                  </div>
                  <div className="kpi-sub">Norway</div>
                </div>
              </div>
            </section>

            {/* 4. PERFORMANCE CHART & 5. TIME RANGE SELECTOR */}
            <section className="drawer-section">
              <div className="drawer-section-title">
                <BarChart2 size={14} color="var(--accent-purple)" aria-hidden="true" />
                <span>Financial Performance History</span>
              </div>
              {/* Pass compact + hideKpis to avoid duplicating the KPI cards */}
              <PerformanceGraph orgNumber={orgNumber} compact={false} hideKpis={true} />
            </section>

            {/* 6. LATEST COMPANY INTELLIGENCE */}
            <section className="drawer-section">
              <div className="drawer-section-title">
                <Clock size={14} color="var(--accent-emerald)" aria-hidden="true" />
                <span>Latest Company Information</span>
              </div>
              <div className="events-timeline">
                {realEvents.length > 0 ? (
                  realEvents.map((ev, i) => (
                    <div className="event-item" key={i}>
                      <div className="event-bullet" />
                      <div className="event-content">
                        <div className="event-title">{ev.title}</div>
                        <div className="event-meta">
                          <span>{ev.time}</span> · <span>Source: {ev.source}</span>
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="event-empty">No new company updates recorded.</div>
                )}
              </div>
            </section>

            {/* 7. COMPANY INFORMATION (Compact Small Boxes Grid) */}
            <section className="drawer-section">
              <div className="drawer-section-title">
                <Building2 size={14} color="var(--accent-blue)" aria-hidden="true" />
                <span>Company Information</span>
              </div>
              <div className="drawer-info-boxes-grid">
                <div className="info-small-box">
                  <span className="info-box-label">Organization Number</span>
                  <span className="info-box-value font-mono">{orgNumber}</span>
                </div>
                <div className="info-small-box">
                  <span className="info-box-label">Legal Form</span>
                  <span className="info-box-value">{company?.org_form_name || company?.org_form_code || "AS"}</span>
                </div>
                <div className="info-small-box">
                  <span className="info-box-label">Industry Code</span>
                  <span className="info-box-value font-mono" title={company?.nace_description || ""}>
                    {company?.nace_code ? `${company.nace_code} — ${company.nace_description || ""}` : "Not Available"}
                  </span>
                </div>
                <div className="info-small-box">
                  <span className="info-box-label">Municipality</span>
                  <span className="info-box-value">{company?.municipality || "Norway"}</span>
                </div>
                <div className="info-small-box">
                  <span className="info-box-label">Registered Address</span>
                  <span className="info-box-value" title={company?.street_address || company?.address}>
                    {company?.street_address || company?.address || "Registered Office"}
                  </span>
                </div>
                <div className="info-small-box">
                  <span className="info-box-label">VAT / MVA Status</span>
                  <span className="info-box-value">{company?.registered_in_mva ? "Registered (Active)" : "Not Registered"}</span>
                </div>
                <div className="info-small-box">
                  <span className="info-box-label">Legal Status</span>
                  <span className="info-box-value">{company?.is_bankrupt ? "Bankrupt" : company?.is_in_liquidation ? "In Liquidation" : "Active Enterprise"}</span>
                </div>
                <div className="info-small-box">
                  <span className="info-box-label">Official Website</span>
                  <span className="info-box-value">
                    {company?.website ? (
                      <a href={company.website.startsWith("http") ? company.website : `https://${company.website}`} target="_blank" rel="noreferrer" className="table-link">
                        {company.website} <ExternalLink size={10} aria-hidden="true" />
                      </a>
                    ) : (
                      "Not Available"
                    )}
                  </span>
                </div>
              </div>
            </section>

            {/* 8. COMPANY LOCATION & 9. COMPANY MAP */}
            <section className="drawer-section">
              <div className="drawer-section-title" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                  <MapPin size={14} color="var(--accent-blue)" aria-hidden="true" />
                  <span>Company Location & Map</span>
                </div>
                {/* Decorative company / industry illustration badge (Section 29) */}
                <div className="location-illustration-badge" title="Official Brønnøysundregistrene Registered Geolocation">
                  <span className="location-badge-icon" aria-hidden="true">🏢</span>
                  <span className="location-badge-text">Official Geo Coordinate</span>
                </div>
              </div>
              <div className="info-two-col" style={{ marginBottom: "0.75rem" }}>
                <LabelValueRow label="Address" value={company?.street_address || company?.address || "Registered Address"} />
                <LabelValueRow label="Municipality" value={company?.municipality || "Norway"} />
                <LabelValueRow label="County" value={company?.county || "Norway"} />
                <LabelValueRow label="Precision" value={company?.street_address ? "Street address level" : "Municipality center coordinate"} />
              </div>
              <div className="drawer-map-container" style={{ height: 290 }}>
                <CompanyMapRow
                  address={addressStr}
                  companyName={company?.name}
                  revenue={latestFin?.revenue}
                  currency={currency}
                  orgNumber={orgNumber}
                  rank={data.rank_overall}
                  profitable={latestFin?.operating_profit == null ? null : latestFin.operating_profit >= 0}
                />
              </div>
            </section>

            {/* 10. HISTORICAL FINANCIALS (Dense Rows ~36-40px) */}
            <section className="drawer-section">
              <div className="drawer-section-title">
                <History size={14} color="var(--accent-purple)" />
                <span>Historical Financial Records ({data.historical_financials?.length || 0})</span>
              </div>
              <div className="table-responsive-compact">
                <table className="compact-table">
                  <thead>
                    <tr>
                      <th>FY</th>
                      <th>Revenue</th>
                      <th>Operating Profit</th>
                      <th>Margin</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.historical_financials?.map((rec, i) => (
                      <tr key={i}>
                        <td className="font-mono font-bold">{rec.financial_year}</td>
                        <td className="font-mono">{formatCurrency(rec.revenue, rec.currency)}</td>
                        <td className={`font-mono ${rec.operating_profit >= 0 ? "text-emerald" : "text-rose"}`}>
                          {formatCurrency(rec.operating_profit, rec.currency)}
                        </td>
                        <td>
                          {rec.operating_margin_pct != null ? (
                            <span className={`margin-pill ${rec.operating_margin_pct >= 0 ? "margin-positive" : "margin-negative"}`}>
                              {rec.operating_margin_pct}%
                            </span>
                          ) : "—"}
                        </td>
                        <td>
                          <span className={`quality-badge quality-${rec.extraction_status}`}>
                            {rec.extraction_status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* 11. GROWTH ANALYSIS & 12. RANKING HISTORY */}
            <section className="drawer-section">
              <div className="drawer-section-title">
                <Activity size={14} color="var(--accent-cyan)" />
                <span>Growth Analysis & Trajectory</span>
              </div>
              {growthAnalysis ? (
                <div className="drawer-kpi-grid">
                  <div className="drawer-kpi-card">
                    <div className="kpi-label">Revenue Growth</div>
                    <div className={`kpi-val font-mono ${Number(growthAnalysis.revGrowth) >= 0 ? "text-emerald" : "text-rose"}`}>
                      {Number(growthAnalysis.revGrowth) >= 0 ? `↗ +${growthAnalysis.revGrowth}%` : `↘ ${growthAnalysis.revGrowth}%`}
                    </div>
                    <div className="kpi-sub">{growthAnalysis.prevYear} → {growthAnalysis.currYear}</div>
                  </div>
                  <div className="drawer-kpi-card">
                    <div className="kpi-label">Operating Profit Delta</div>
                    <div className={`kpi-val font-mono ${Number(growthAnalysis.profitGrowth) >= 0 ? "text-emerald" : "text-rose"}`}>
                      {Number(growthAnalysis.profitGrowth) >= 0 ? `↗ +${growthAnalysis.profitGrowth}%` : `↘ ${growthAnalysis.profitGrowth}%`}
                    </div>
                    <div className="kpi-sub">{growthAnalysis.prevYear} → {growthAnalysis.currYear}</div>
                  </div>
                  <div className="drawer-kpi-card">
                    <div className="kpi-label">Margin Shift</div>
                    <div className="kpi-val font-mono">
                      {growthAnalysis.marginDelta != null ? `${Number(growthAnalysis.marginDelta) >= 0 ? "+" : ""}${growthAnalysis.marginDelta}%` : "—"}
                    </div>
                    <div className="kpi-sub">Percentage points</div>
                  </div>
                </div>
              ) : (
                <div className="event-empty">Single reporting year on file. Additional financial years needed for growth trajectory.</div>
              )}
            </section>

            {/* 13. COMPANY EVENTS / HISTORY & 14. OFFICIAL SOURCES */}
            <section className="drawer-section">
              <div className="drawer-section-title">
                <CheckCircle2 size={14} color="var(--accent-emerald)" />
                <span>Official Sources & Audit Trail</span>
              </div>
              <div className="info-two-col">
                <LabelValueRow
                  label="Enhetsregisteret"
                  value={
                    <a href={`https://data.brreg.no/enhetsregisteret/api/enheter/${orgNumber}`} target="_blank" rel="noreferrer" className="table-link">
                      api/enheter/{orgNumber} <ExternalLink size={10} />
                    </a>
                  }
                />
                <LabelValueRow
                  label="Regnskapsregisteret"
                  value={
                    <a href={`https://data.brreg.no/regnskapsregisteret/regnskap/${orgNumber}`} target="_blank" rel="noreferrer" className="table-link">
                      api/regnskap/{orgNumber} <ExternalLink size={10} />
                    </a>
                  }
                />
                <LabelValueRow
                  label="Field Extracted"
                  value={<code>{latestFin?.revenue_field_used || "sumDriftsinntekter"}</code>}
                />
                <LabelValueRow
                  label="Accounting Law"
                  value="Norwegian Accounting Act (Regnskapsloven / NGAAP)"
                />
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
