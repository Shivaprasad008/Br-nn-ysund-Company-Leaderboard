/**
 * PerformanceGraph — Stock-style company revenue & financial performance chart.
 *
 * Professional financial visualization showing:
 * - Header KPI cards (Revenue, Growth %, Operating Profit, Employees, Rank, Rank Movement, Financial Year)
 * - Main D3 Line / Area chart across historical financial years
 * - Metric tabs: Revenue | Profit | Employees | Rank
 * - Hover tooltip with Year, Value, YoY Growth, Rank, Status
 * - Single-year state: Compact current performance card with "Add more financial years to see the performance trend."
 * - Zero-year state: "No financial history available to chart yet."
 * - Clearly labeled as COMPANY PERFORMANCE (never stock price).
 */
import React, { useEffect, useRef, useState } from "react";
import * as d3 from "d3";
import { fetchPerformanceSeries } from "../api";
import {
  TrendingUp, TrendingDown, BarChart2, Users, Trophy, DollarSign,
  Activity, Calendar, Info
} from "lucide-react";

function fmtValue(v, currency = "NOK") {
  if (v == null) return "Not Available";
  const abs = Math.abs(v);
  if (abs >= 1e9) return `${(v / 1e9).toFixed(2)}B ${currency}`;
  if (abs >= 1e6) return `${(v / 1e6).toFixed(1)}M ${currency}`;
  if (abs >= 1e3) return `${(v / 1e3).toFixed(0)}K ${currency}`;
  return `${v.toLocaleString("no-NO")} ${currency}`;
}

function fmtShort(v) {
  if (v == null) return "N/A";
  const abs = Math.abs(v);
  if (abs >= 1e9) return `${(v / 1e9).toFixed(1)}B`;
  if (abs >= 1e6) return `${(v / 1e6).toFixed(1)}M`;
  if (abs >= 1e3) return `${(v / 1e3).toFixed(0)}K`;
  return `${v.toFixed(0)}`;
}

export default function PerformanceGraph({ orgNumber, compact = false, hideKpis = false }) {
  const svgRef = useRef(null);
  const wrapperRef = useRef(null);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeMetricTab, setActiveMetricTab] = useState("revenue"); // "revenue" | "profit" | "employees" | "rank"
  const [range, setRange] = useState("MAX"); // "1H" | "1D" | "1W" | "1M" | "3M" | "6M" | "1Y" | "3Y" | "5Y" | "MAX"
  const [tooltip, setTooltip] = useState(null);
  const [dimensions, setDimensions] = useState({ width: 500, height: compact ? 60 : 300 });

  // Fetch performance series
  useEffect(() => {
    if (!orgNumber) return;
    setLoading(true);
    setError(null);
    fetchPerformanceSeries(orgNumber)
      .then((d) => {
        setData(d);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message);
        setLoading(false);
      });
  }, [orgNumber]);

  // Handle resize
  useEffect(() => {
    if (!wrapperRef.current) return;
    const obs = new ResizeObserver(([entry]) => {
      const w = entry.contentRect.width;
      setDimensions({ width: w || 500, height: compact ? 60 : 300 });
    });
    obs.observe(wrapperRef.current);
    return () => obs.disconnect();
  }, [compact]);

  const isSubAnnual = ["1H", "1D", "1W", "1M", "3M", "6M"].includes(range);

  // Draw chart
  useEffect(() => {
    if (!data || !svgRef.current) return;

    const series = data.series || [];
    let filteredSeries = series;
    if (range === "1Y") filteredSeries = series.slice(-1);
    else if (range === "3Y") filteredSeries = series.slice(-3);
    else if (range === "5Y") filteredSeries = series.slice(-5);
    else if (range === "MAX") filteredSeries = series;
    else if (isSubAnnual) filteredSeries = []; // honest empty state

    // Do not draw multi-year D3 chart if less than 2 points
    if (filteredSeries.length < 2) return;

    const { width, height } = dimensions;
    const margin = compact
      ? { top: 4, right: 4, bottom: 4, left: 4 }
      : { top: 20, right: 24, bottom: 36, left: 72 };

    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;
    if (innerW <= 0 || innerH <= 0) return;

    const currency = data.currency || "NOK";
    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();

    // Define defs & gradients
    const defs = svg.append("defs");

    // Green gradient
    const greenGrad = defs.append("linearGradient")
      .attr("id", "perf-grad-green")
      .attr("x1", "0%").attr("y1", "0%")
      .attr("x2", "0%").attr("y2", "100%");
    greenGrad.append("stop").attr("offset", "0%").attr("stop-color", "#16A34A").attr("stop-opacity", 0.35);
    greenGrad.append("stop").attr("offset", "100%").attr("stop-color", "#16A34A").attr("stop-opacity", 0.02);

    // Red gradient
    const redGrad = defs.append("linearGradient")
      .attr("id", "perf-grad-red")
      .attr("x1", "0%").attr("y1", "0%")
      .attr("x2", "0%").attr("y2", "100%");
    redGrad.append("stop").attr("offset", "0%").attr("stop-color", "#DC2626").attr("stop-opacity", 0.35);
    redGrad.append("stop").attr("offset", "100%").attr("stop-color", "#DC2626").attr("stop-opacity", 0.02);

    // Blue gradient for employees/rank
    const blueGrad = defs.append("linearGradient")
      .attr("id", "perf-grad-blue")
      .attr("x1", "0%").attr("y1", "0%")
      .attr("x2", "0%").attr("y2", "100%");
    blueGrad.append("stop").attr("offset", "0%").attr("stop-color", "#2563EB").attr("stop-opacity", 0.35);
    blueGrad.append("stop").attr("offset", "100%").attr("stop-color", "#2563EB").attr("stop-opacity", 0.02);

    // Extract values based on active metric tab
    const getMetricVal = (d) => {
      if (activeMetricTab === "profit") return d.operating_profit ?? 0;
      if (activeMetricTab === "employees") return d.employee_count ?? d.employees ?? 0;
      if (activeMetricTab === "rank") return d.rank ?? 1;
      return d.revenue ?? 0; // default revenue
    };

    // Scales
    const xScale = d3.scaleLinear()
      .domain([
        filteredSeries[0].financial_year,
        filteredSeries[filteredSeries.length - 1].financial_year,
      ])
      .range([0, innerW]);

    const vals = filteredSeries.map(getMetricVal);
    let minVal = d3.min(vals) ?? 0;
    let maxVal = d3.max(vals) ?? 1;

    // For rank, lower is better (invert y-scale)
    const isRank = activeMetricTab === "rank";
    if (isRank) {
      minVal = Math.max(1, minVal);
    } else {
      minVal = Math.min(0, minVal);
      if (minVal === maxVal) maxVal = minVal + 1000;
    }

    const pad = (maxVal - minVal) * 0.1 || 10;
    const yScale = d3.scaleLinear()
      .domain(isRank ? [maxVal + 2, Math.max(1, minVal - 1)] : [minVal - (minVal < 0 ? pad : 0), maxVal + pad])
      .range([innerH, 0]);

    const g = svg.append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    // Grid lines (non-compact)
    if (!compact) {
      g.append("g")
        .attr("class", "grid")
        .call(
          d3.axisLeft(yScale)
            .ticks(5)
            .tickSize(-innerW)
            .tickFormat("")
        )
        .selectAll(".tick line")
        .attr("stroke", "var(--border-subtle)")
        .attr("stroke-dasharray", "3 3");

      g.select(".domain").remove();
    }

    // Determine overall trend
    const firstVal = getMetricVal(filteredSeries[0]);
    const lastVal = getMetricVal(filteredSeries[filteredSeries.length - 1]);
    const isUp = isRank ? lastVal <= firstVal : lastVal >= firstVal;
    const activeGrad = activeMetricTab === "employees" ? "url(#perf-grad-blue)" : isUp ? "url(#perf-grad-green)" : "url(#perf-grad-red)";
    const activeColor = activeMetricTab === "employees" ? "#2563EB" : isUp ? "#16A34A" : "#DC2626";

    // Area generator
    const areaGen = d3.area()
      .x((d) => xScale(d.financial_year))
      .y0(innerH)
      .y1((d) => yScale(getMetricVal(d)))
      .curve(d3.curveMonotoneX);

    // Render area
    g.append("path")
      .datum(filteredSeries)
      .attr("fill", activeGrad)
      .attr("d", areaGen);

    // Line generator
    const lineGen = d3.line()
      .x((d) => xScale(d.financial_year))
      .y((d) => yScale(getMetricVal(d)))
      .curve(d3.curveMonotoneX);

    // Render line
    g.append("path")
      .datum(filteredSeries)
      .attr("fill", "none")
      .attr("stroke", activeColor)
      .attr("stroke-width", compact ? 2 : 2.75)
      .attr("stroke-linecap", "round")
      .attr("d", lineGen);

    // Zero-line if needed
    if (!compact && minVal < 0 && maxVal > 0 && !isRank) {
      g.append("line")
        .attr("x1", 0).attr("x2", innerW)
        .attr("y1", yScale(0)).attr("y2", yScale(0))
        .attr("stroke", "var(--border-subtle)")
        .attr("stroke-width", 1.5)
        .attr("stroke-dasharray", "4 4");
    }

    // Data points & hover targets
    filteredSeries.forEach((d, i) => {
      const cx = xScale(d.financial_year);
      const cy = yScale(getMetricVal(d));

      if (!compact) {
        // Outer dot
        g.append("circle")
          .attr("cx", cx)
          .attr("cy", cy)
          .attr("r", 5)
          .attr("fill", "var(--bg-card)")
          .attr("stroke", activeColor)
          .attr("stroke-width", 2.5);

        // Hover hitbox
        g.append("circle")
          .attr("cx", cx)
          .attr("cy", cy)
          .attr("r", 18)
          .attr("fill", "transparent")
          .style("cursor", "pointer")
          .on("mouseenter", (event) => {
            const rect = wrapperRef.current?.getBoundingClientRect();
            setTooltip({
              x: event.clientX - (rect?.left || 0),
              y: event.clientY - (rect?.top || 0),
              year: d.financial_year,
              revenue: d.revenue,
              profit: d.operating_profit,
              employees: d.employee_count ?? d.employees,
              rank: d.rank,
              growthPct: d.growth_pct ?? d.revenue_growth_pct,
              status: d.extraction_status,
              currency,
            });
          })
          .on("mouseleave", () => setTooltip(null));
      }
    });

    // Axes (non-compact)
    if (!compact) {
      // X-Axis
      const xAxis = d3.axisBottom(xScale)
        .ticks(filteredSeries.length)
        .tickFormat((y) => String(Math.round(y)));

      g.append("g")
        .attr("transform", `translate(0,${innerH})`)
        .call(xAxis)
        .selectAll("text")
        .attr("fill", "var(--text-secondary)")
        .attr("font-size", "11px")
        .attr("font-family", "Arial, Helvetica, sans-serif");

      // Y-Axis
      const yAxis = d3.axisLeft(yScale)
        .ticks(5)
        .tickFormat((v) => (isRank ? `#${Math.round(v)}` : activeMetricTab === "employees" ? Math.round(v) : `${fmtShort(v)} ${currency}`));

      g.append("g")
        .call(yAxis)
        .selectAll("text")
        .attr("fill", "var(--text-secondary)")
        .attr("font-size", "10px")
        .attr("font-family", "Arial, Helvetica, sans-serif");
    }
  }, [data, dimensions, range, compact, activeMetricTab]);

  if (loading) {
    return (
      <div className="perf-loading">
        <Activity className="spin" size={20} color="var(--accent-blue)" />
        <span>Loading company performance data...</span>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="perf-error">
        <Info size={16} />
        <span>Performance data: {error || "Not Available"}</span>
      </div>
    );
  }

  const series = data.series || [];
  const latestPoint = series.length > 0 ? series[series.length - 1] : null;
  const prevPoint = series.length > 1 ? series[series.length - 2] : null;

  // YoY Growth calculation
  const growthPct = data.growth_pct != null
    ? data.growth_pct
    : latestPoint && prevPoint && prevPoint.revenue && latestPoint.revenue
    ? (((latestPoint.revenue - prevPoint.revenue) / prevPoint.revenue) * 100).toFixed(1)
    : null;

  // Rank movement
  const rankMovement = latestPoint && prevPoint && prevPoint.rank && latestPoint.rank
    ? prevPoint.rank - latestPoint.rank // Positive means improved (e.g. #24 to #18 is +6)
    : null;

  return (
    <div className="perf-container" ref={wrapperRef}>
      {/* Performance Header Section */}
      {/* Compact Financial Terminal Header */}
      {!compact && (
        <div className="perf-terminal-header">
          <div className="perf-terminal-top">
            <div>
              <h3 className="perf-terminal-title">Financial Performance</h3>
              <p className="perf-terminal-subtitle">Company statutory financial history</p>
            </div>
            {data?.company_name && (
              <div className="perf-terminal-entity">
                <span className="perf-entity-name">{data.company_name}</span>
                <span className="perf-entity-org font-mono">Org. {orgNumber}</span>
              </div>
            )}
          </div>

          {/* Compact 4-Metric Horizontal Module */}
          {!hideKpis && (
            <div className="perf-terminal-kpi-row">
              {/* 1. Revenue */}
              <div className="perf-terminal-kpi">
                <div className="perf-kpi-label-compact">Revenue</div>
                <div className="perf-kpi-val-compact font-mono">
                  {latestPoint?.revenue != null ? fmtValue(latestPoint.revenue, data.currency) : "Not Available"}
                </div>
                <div className="perf-kpi-meta-compact">
                  <span className="font-mono">FY {latestPoint?.financial_year || "2025"}</span>
                  {growthPct != null && (
                    <span className={`perf-growth-pill font-mono ${Number(growthPct) >= 0 ? "pos" : "neg"}`}>
                      {Number(growthPct) >= 0 ? `↑ +${growthPct}%` : `↓ ${growthPct}%`}
                    </span>
                  )}
                </div>
              </div>

              {/* 2. Profit */}
              <div className="perf-terminal-kpi">
                <div className="perf-kpi-label-compact">Profit</div>
                <div className={`perf-kpi-val-compact font-mono ${latestPoint?.operating_profit != null && latestPoint.operating_profit >= 0 ? "text-emerald" : latestPoint?.operating_profit != null ? "text-rose" : ""}`}>
                  {latestPoint?.operating_profit != null ? fmtValue(latestPoint.operating_profit, data.currency) : "—"}
                </div>
                <div className="perf-kpi-meta-compact">
                  {latestPoint?.operating_margin_pct != null ? (
                    <span className="perf-margin-text font-mono">{latestPoint.operating_margin_pct}% margin</span>
                  ) : (
                    <span>Operating Result</span>
                  )}
                </div>
              </div>

              {/* 3. Employees */}
              <div className="perf-terminal-kpi">
                <div className="perf-kpi-label-compact">Employees</div>
                <div className="perf-kpi-val-compact font-mono">
                  {latestPoint?.employee_count ?? latestPoint?.employees ?? "—"}
                </div>
                <div className="perf-kpi-meta-compact">Registered Staff</div>
              </div>

              {/* 4. Rank */}
              <div className="perf-terminal-kpi">
                <div className="perf-kpi-label-compact">Rank</div>
                <div className="perf-kpi-val-compact font-mono">
                  {latestPoint?.rank != null ? `#${latestPoint.rank}` : "—"}
                </div>
                <div className="perf-kpi-meta-compact">
                  {rankMovement != null && rankMovement !== 0 ? (
                    <span className={`perf-rank-delta font-mono ${rankMovement > 0 ? "text-emerald" : "text-rose"}`}>
                      {rankMovement > 0 ? `↑ +${rankMovement}` : `↓ ${Math.abs(rankMovement)}`} YoY
                    </span>
                  ) : (
                    <span>National Position</span>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Metric Selector Tabs & Time Range Controls */}
          <div className="perf-terminal-toolbar">
            <div className="perf-metric-tabs-compact">
              {[
                { id: "revenue", label: "Revenue", icon: <DollarSign size={12} /> },
                { id: "profit", label: "Profit", icon: <TrendingUp size={12} /> },
                { id: "employees", label: "Employees", icon: <Users size={12} /> },
                { id: "rank", label: "Rank", icon: <Trophy size={12} /> },
              ].map((t) => (
                <button
                  key={t.id}
                  className={`perf-tab-btn-compact ${activeMetricTab === t.id ? "active" : ""}`}
                  onClick={() => setActiveMetricTab(t.id)}
                  type="button"
                >
                  {t.icon}
                  <span>{t.label}</span>
                </button>
              ))}
            </div>

            <div className="perf-range-controls-compact">
              {["1H", "1D", "1W", "1M", "1Y", "3Y", "5Y", "MAX"].map((r) => {
                const isSub = ["1H", "1D", "1W", "1M"].includes(r);
                return (
                  <button
                    key={r}
                    disabled={isSub}
                    className={`perf-range-pill ${range === r ? "active" : ""} ${isSub ? "disabled" : ""}`}
                    onClick={() => !isSub && setRange(r)}
                    title={isSub ? "Statutory accounts are filed annually (NGAAP)" : `View ${r} range`}
                    type="button"
                  >
                    {r}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Chart Body */}
      {isSubAnnual ? (
        <div className="perf-empty-card" style={{ padding: "2rem 1rem", textAlign: "center", color: "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center", gap: "0.5rem", background: "var(--bg-tertiary)", borderRadius: "var(--radius-md)" }}>
          <Info size={16} color="var(--accent-amber)" />
          <span style={{ fontSize: "0.82rem" }}>
            Insufficient historical data for {range}: Regnskapsregisteret filings are submitted as statutory annual accounts. Intraday and monthly granularity are unavailable.
          </span>
        </div>
      ) : series.length >= 2 ? (
        <div className="perf-svg-wrapper" style={{ position: "relative" }}>
          <svg
            ref={svgRef}
            width="100%"
            height={dimensions.height}
            style={{ overflow: "visible" }}
          />

          {/* Hover Tooltip */}
          {tooltip && (
            <div
              className="perf-tooltip"
              style={{
                left: Math.min(tooltip.x + 12, dimensions.width - 180),
                top: Math.max(tooltip.y - 70, 10),
              }}
            >
              <div className="tooltip-year">{tooltip.year} Fiscal Year</div>
              <div className="tooltip-row">
                <span>Revenue:</span>
                <strong>{fmtValue(tooltip.revenue, tooltip.currency)}</strong>
              </div>
              {tooltip.profit != null && (
                <div className="tooltip-row">
                  <span>Operating Profit:</span>
                  <strong>{fmtValue(tooltip.profit, tooltip.currency)}</strong>
                </div>
              )}
              {tooltip.rank != null && (
                <div className="tooltip-row">
                  <span>Rank:</span>
                  <strong>#{tooltip.rank}</strong>
                </div>
              )}
              {tooltip.growthPct != null && (
                <div className="tooltip-row">
                  <span>YoY Growth:</span>
                  <strong style={{ color: Number(tooltip.growthPct) >= 0 ? "var(--accent-emerald)" : "var(--accent-rose)" }}>
                    {Number(tooltip.growthPct) >= 0 ? `+${tooltip.growthPct}%` : `${tooltip.growthPct}%`}
                  </strong>
                </div>
              )}
            </div>
          )}
        </div>
      ) : series.length === 1 ? (
        /* Single year quiet footnote line — no redundant duplicate boxes */
        <p className="perf-single-year-caption">
          Latest available revenue filed with Regnskapsregisteret. Add more financial years to see the performance trend.
        </p>
      ) : (
        /* Zero year state */
        <div className="perf-empty-card">
          <Info size={18} />
          <span>No financial history available to chart yet.</span>
        </div>
      )}
    </div>
  );
}
