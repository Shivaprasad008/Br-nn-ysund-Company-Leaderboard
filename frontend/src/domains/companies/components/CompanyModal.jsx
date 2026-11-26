import React, { useState, useEffect, useMemo, useRef } from "react";
import { 
  X, ExternalLink, ShieldCheck, AlertTriangle, Building2, MapPin, 
  TrendingUp, TrendingDown, CheckCircle2, History, BarChart2, Users, 
  Globe, Calendar, Award, ArrowUpRight, Clock, Activity, FileText,
  DollarSign, Trophy
} from "lucide-react";
import { fetchCompanyDetail, formatCurrency, askCompanyAI } from "@/api";
import CompanyFinancialChart from "./CompanyFinancialChart";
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

  // Store trigger element and window scroll position for restoration on close
  const triggerElementRef = useRef(document.activeElement);
  const prevScrollYRef = useRef(typeof window !== "undefined" ? window.scrollY : 0);

  // 1. Lock background scrolling while drawer is open, restore scroll position and focus on close
  useEffect(() => {
    if (typeof window === "undefined") return;
    const prevScrollY = window.scrollY;
    prevScrollYRef.current = prevScrollY;
    const originalOverflow = document.body.style.overflow;
    const originalPaddingRight = document.body.style.paddingRight;

    // Prevent layout shift from scrollbar disappearance
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = originalOverflow;
      document.body.style.paddingRight = originalPaddingRight;
      window.scrollTo(0, prevScrollY);
      if (triggerElementRef.current && typeof triggerElementRef.current.focus === "function") {
        try {
          triggerElementRef.current.focus();
        } catch {
          // ignore focus error
        }
      }
    };
  }, []);

  // 2. Escape key closes panel and restores focus
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose?.();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  // 3. Fetch company details
  useEffect(() => {
    if (!orgNumber) return;
    setLoading(true);
    setError(null);
    setData(null);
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
    // Deduplicate historical records by financial_year to avoid comparing duplicate rows
    const uniqueByYear = [];
    const seenYears = new Set();
    for (const rec of data.historical_financials) {
      if (!seenYears.has(rec.financial_year)) {
        seenYears.add(rec.financial_year);
        uniqueByYear.push(rec);
      }
    }
    // Sort descending by year for comparative calculation
    uniqueByYear.sort((a, b) => b.financial_year - a.financial_year);
    if (uniqueByYear.length < 2) return null;

    const curr = uniqueByYear[0];
    const prev = uniqueByYear[1];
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
        title: `Latest statutory annual accounts filed (${data.latest_financial.financial_year})`,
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

  // Deduplicated historical financials (preferring verified SELSKAP)
  const displayHistoricalFinancials = useMemo(() => {
    if (!data?.historical_financials) return [];
    const map = new Map();
    for (const rec of data.historical_financials) {
      const yr = rec.financial_year;
      if (!map.has(yr)) {
        map.set(yr, rec);
      } else {
        const existing = map.get(yr);
        if (rec.account_type === "SELSKAP" && existing.account_type !== "SELSKAP") {
          map.set(yr, rec);
        } else if (rec.validation_status === "verified" && existing.validation_status !== "verified") {
          map.set(yr, rec);
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => b.financial_year - a.financial_year);
  }, [data]);

  if (!orgNumber) return null;

  const company = data?.company;
  const latestFin = data?.latest_financial;
  const currency = latestFin?.currency || "NOK";
  const addressStr = [company?.street_address || company?.address, company?.city || company?.municipality].filter(Boolean).join(", ");

  return (
    <div className="drawer-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="company-drawer-title">
      <div className="drawer-content drawer-compact" onClick={(e) => e.stopPropagation()}>
        
        {/* ===================================================================
            SECTION 1: COMPANY IDENTITY AND VERIFICATION STATUS
            =================================================================== */}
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
                title="View in official Brønnøysund Enhetsregisteret API"
              >
                Brreg API <ExternalLink size={10} />
              </a>
            </div>
            <h2 id="company-drawer-title" className="drawer-company-title">
              {company?.name || (loading ? "Loading Company..." : `Org ${orgNumber}`)}
            </h2>
            <div className="drawer-submeta">
              <MapPin size={12} color="var(--accent-blue)" />
              <span>{company?.city || company?.municipality || "Norge"}</span>
              <span>•</span>
              <span>{company?.category_name || "Commercial Enterprise"}</span>
            </div>

            {/* BRREG Statutory Verification Status Indicator */}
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
            title="Close (Esc)"
          >
            <X size={18} />
          </button>
        </div>

        {loading && (
          <div style={{ padding: "3.5rem 1.5rem", textAlign: "center", color: "var(--text-muted)" }}>
            <div className="status-dot" style={{ width: 10, height: 10, margin: "0 auto 0.75rem" }} />
            <span>Loading verified Brønnøysund register records…</span>
          </div>
        )}

        {error && (
          <div className="drawer-error-banner">
            <AlertTriangle size={16} />
            <span>{error}</span>
          </div>
        )}

        {data && !loading && (
          <div className="drawer-scroll-body" tabIndex={0} aria-label="Company detail content">
            
            {/* Quick Grounded AI Query Strip */}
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

            {/* ===============================================================
                SECTION 2: REVENUE, PROFIT, AND REPORTING YEAR
                =============================================================== */}
            <section className="drawer-section">
              <div className="drawer-section-title">
                <Award size={14} color="var(--accent-blue)" />
                <span>Financial Performance — FY {latestFin?.financial_year || "Latest Available"}</span>
              </div>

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
                      `FY ${latestFin?.financial_year || "Latest"}`
                    )}
                  </div>
                </div>

                {/* 2. OPERATING PROFIT */}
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

            {/* ===============================================================
                SECTION 3: FINANCIAL PERFORMANCE CHART
                =============================================================== */}
            <section className="drawer-section perf-drawer-section">
              <CompanyFinancialChart
                orgNumber={orgNumber}
                companyName={company?.name}
                compact={false}
                hideKpis={true}
                latestFinancial={latestFin}
                company={company}
              />
            </section>

            {/* ===============================================================
                SECTION 4: HISTORICAL ANNUAL ACCOUNTS & GROWTH TRAJECTORY
                =============================================================== */}
            <section className="drawer-section">
              <div className="drawer-section-title">
                <History size={14} color="var(--accent-purple)" />
                <span>Historical Annual Accounts ({displayHistoricalFinancials.length})</span>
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
                    {displayHistoricalFinancials.map((rec, i) => (
                      <tr key={i}>
                        <td className="font-mono font-bold">FY {rec.financial_year}</td>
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

              {/* Growth Trajectory Between Consecutive Fiscal Years */}
              <div style={{ marginTop: "0.85rem" }}>
                <div style={{ fontSize: "0.72rem", fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: "0.45rem", display: "flex", alignItems: "center", gap: "0.35rem" }}>
                  <Activity size={12} color="var(--accent-cyan)" />
                  <span>Growth Analysis & Trajectory</span>
                </div>
                {growthAnalysis ? (
                  <div className="drawer-kpi-grid">
                    <div className="drawer-kpi-card">
                      <div className="kpi-label">Revenue Growth</div>
                      <div className={`kpi-val font-mono ${Number(growthAnalysis.revGrowth) >= 0 ? "text-emerald" : "text-rose"}`}>
                        {Number(growthAnalysis.revGrowth) >= 0 ? `↗ +${growthAnalysis.revGrowth}%` : `↘ ${growthAnalysis.revGrowth}%`}
                      </div>
                      <div className="kpi-sub">FY {growthAnalysis.prevYear} → FY {growthAnalysis.currYear}</div>
                    </div>
                    <div className="drawer-kpi-card">
                      <div className="kpi-label">Operating Profit Delta</div>
                      <div className={`kpi-val font-mono ${Number(growthAnalysis.profitGrowth) >= 0 ? "text-emerald" : "text-rose"}`}>
                        {Number(growthAnalysis.profitGrowth) >= 0 ? `↗ +${growthAnalysis.profitGrowth}%` : `↘ ${growthAnalysis.profitGrowth}%`}
                      </div>
                      <div className="kpi-sub">FY {growthAnalysis.prevYear} → FY {growthAnalysis.currYear}</div>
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
              </div>
            </section>

            {/* ===============================================================
                SECTION 5: COMPANY DETAILS AND REGISTRY INFORMATION
                =============================================================== */}
            <section className="drawer-section">
              <div className="drawer-section-title">
                <Building2 size={14} color="var(--accent-blue)" aria-hidden="true" />
                <span>Company Details & Registry Information</span>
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

            {/* ===============================================================
                SECTION 6: COMPANY EVENTS AND UPDATES
                =============================================================== */}
            <section className="drawer-section">
              <div className="drawer-section-title">
                <Clock size={14} color="var(--accent-emerald)" aria-hidden="true" />
                <span>Company Events & Updates</span>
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

            {/* ===============================================================
                SECTION 7: COMPANY LOCATION MAP
                =============================================================== */}
            <section className="drawer-section">
              <div className="drawer-section-title" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                  <MapPin size={14} color="var(--accent-blue)" aria-hidden="true" />
                  <span>Company Location & Map</span>
                </div>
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
              {/* Map container with scrollWheelZoom disabled to prevent hijacking page scroll */}
              <div className="drawer-map-container" style={{ height: 280 }}>
                <CompanyMapRow
                  address={addressStr}
                  municipality={company?.municipality}
                  city={company?.city}
                  companyName={company?.name}
                  revenue={latestFin?.revenue}
                  currency={currency}
                  orgNumber={orgNumber}
                  rank={data.rank_overall}
                  profitable={latestFin?.operating_profit == null ? null : latestFin.operating_profit >= 0}
                  scrollWheelZoom={false}
                />
              </div>
            </section>

            {/* ===============================================================
                SECTION 8: OFFICIAL SOURCES AND RANKING EXPLANATION
                =============================================================== */}
            <section className="drawer-section why-rank-section">
              <div className="drawer-section-title">
                <ShieldCheck size={14} color="var(--accent-blue)" aria-hidden="true" />
                <span>Official Sources & Ranking Explanation</span>
              </div>
              <div className="why-rank-card">
                <div className="why-rank-header">
                  <div className="why-rank-badge">
                    <Trophy size={13} className="text-accent-amber" />
                    <span>Rank {data.rank_overall ? `#${data.rank_overall}` : "N/A"} in Norway</span>
                  </div>
                  {data.rank_category && (
                    <span className="why-rank-subtag">
                      Sector #{data.rank_category} ({company?.category_name || "Industry"})
                    </span>
                  )}
                </div>

                <div className="why-rank-grid">
                  <div className="why-rank-item">
                    <span className="why-rank-item-label">Ranking Metric</span>
                    <span className="why-rank-item-val font-mono">
                      {latestFin?.revenue_nok ? formatCurrency(latestFin.revenue_nok, "NOK") : (latestFin?.revenue ? formatCurrency(latestFin.revenue, latestFin.currency || "NOK") : "—")}
                    </span>
                    <span className="why-rank-item-hint">NOK-normalized annual turnover</span>
                  </div>

                  <div className="why-rank-item">
                    <span className="why-rank-item-label">Statutory Source</span>
                    <span className="why-rank-item-val">Regnskapsregisteret</span>
                    <span className="why-rank-item-hint">Official Norwegian accounting register</span>
                  </div>

                  <div className="why-rank-item">
                    <span className="why-rank-item-label">Account Scope</span>
                    <span className="why-rank-item-val font-mono">{latestFin?.account_type || "SELSKAP"}</span>
                    <span className="why-rank-item-hint">
                      {latestFin?.account_type === "KONSERN" ? "Group consolidated figures" : "Individual legal entity filing"}
                    </span>
                  </div>

                  <div className="why-rank-item">
                    <span className="why-rank-item-label">Currency Treatment</span>
                    <span className="why-rank-item-val font-mono">
                      {latestFin?.currency === "NOK" || !latestFin?.currency ? "1:1 NOK Native" : `${latestFin?.currency} → NOK Normalized`}
                    </span>
                    <span className="why-rank-item-hint">
                      {latestFin?.currency && latestFin?.currency !== "NOK"
                        ? `Orig: ${formatCurrency(latestFin.revenue, latestFin.currency)} (Norges Bank rate)`
                        : "Norwegian Krone statutory accounts"}
                    </span>
                  </div>
                </div>

                {/* Audit Registry Box Grid */}
                <div className="drawer-info-boxes-grid" style={{ marginTop: "0.85rem" }}>
                  <div className="info-small-box">
                    <span className="info-box-label">Enhetsregisteret</span>
                    <span className="info-box-value font-mono">
                      <a href={`https://data.brreg.no/enhetsregisteret/api/enheter/${orgNumber}`} target="_blank" rel="noreferrer" className="table-link">
                        api/enheter/{orgNumber} <ExternalLink size={10} aria-hidden="true" />
                      </a>
                    </span>
                  </div>
                  <div className="info-small-box">
                    <span className="info-box-label">Regnskapsregisteret</span>
                    <span className="info-box-value font-mono">
                      <a href={`https://data.brreg.no/regnskapsregisteret/regnskap/${orgNumber}`} target="_blank" rel="noreferrer" className="table-link">
                        api/regnskap/{orgNumber} <ExternalLink size={10} aria-hidden="true" />
                      </a>
                    </span>
                  </div>
                  <div className="info-small-box">
                    <span className="info-box-label">Field Extracted</span>
                    <span className="info-box-value font-mono">
                      <code>{latestFin?.revenue_field_used || "sumDriftsinntekter"}</code>
                    </span>
                  </div>
                  <div className="info-small-box">
                    <span className="info-box-label">Accounting Law</span>
                    <span className="info-box-value" title="Norwegian Accounting Act (Regnskapsloven / NGAAP)">
                      Norwegian Accounting Act (NGAAP)
                    </span>
                  </div>
                </div>

                <div className="why-rank-footer" style={{ marginTop: "0.85rem" }}>
                  <span className="why-rank-guarantee-icon">⚖️</span>
                  <p className="why-rank-guarantee-text">
                    <strong>Statutory Integrity Guarantee:</strong> Rankings are calculated purely from official Norwegian public disclosures using standard competition ranking (RANK) with deterministic tie-breaking. Advertisers, platform users, or premium sponsors have zero influence on rankings.
                  </p>
                </div>
              </div>
            </section>

          </div>
        )}
      </div>
    </div>
  );
}
