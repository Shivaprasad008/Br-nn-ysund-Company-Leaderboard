/**
 * PerformanceGraph - Stock-style company financial performance chart.
 *
 * Professional financial visualization showing:
 * - Clean section header: Title, Subtitle, Company Name, Org Number properly aligned
 * - Compact aligned KPI cards: Revenue, Operating Profit, Revenue Growth, Employees, National Rank, Rank Movement, Fiscal Year
 * - Metric tabs: [ Revenue ] [ Profit ] [ Employees ] [ Rank ] with proper SVG icons
 * - Complete time-range selector: 1H | 1D | 1W | 1M | 3M | 6M | 1Y | 3Y | 5Y | MAX
 * - Range-specific grounded unavailable states (no fake intraday/monthly data)
 * - Multi-year state: Interactive D3 line & area chart with hover tooltip
 * - Single-year state: Plots the actual recorded data point accurately on axes with reference guide, glow halo, and callout badge
 * - No metric: Clear "No data available for this metric" message
 * - Footnote: Statutory source, Financial Year, and real verification timestamp
 */
import React, { useEffect, useRef, useState, useMemo, useCallback } from "react";
import * as d3 from "d3";
import { fetchPerformanceSeries, formatCurrency } from "@/api";
import {
  TrendingUp, BarChart2, Users, Trophy, DollarSign,
  Activity, Info, AlertCircle, RefreshCw, ArrowUpRight, ArrowDownRight, Minus
} from "lucide-react";
import "./PerformanceGraph.css";

function fmtValue(v, currency = "NOK") {
  if (v == null) return "Not Available";
  const abs = Math.abs(v);
  if (abs >= 1e9) return `${(v / 1e9).toFixed(2)}B ${currency}`;
  if (abs >= 1e6) return `${(v / 1e6).toFixed(1)}M ${currency}`;
  if (abs >= 1e3) return `${(v / 1e3).toFixed(0)}K ${currency}`;
  return `${Number(v).toLocaleString("no-NO")} ${currency}`;
}

function fmtShort(v) {
  if (v == null) return "N/A";
  const abs = Math.abs(v);
  if (abs >= 1e9) return `${(v / 1e9).toFixed(1)}B`;
  if (abs >= 1e6) return `${(v / 1e6).toFixed(1)}M`;
  if (abs >= 1e3) return `${(v / 1e3).toFixed(0)}K`;
  return `${v.toFixed(0)}`;
}

const METRIC_TABS = [
  { id: "revenue", label: "Revenue", icon: DollarSign },
  { id: "profit", label: "Profit", icon: TrendingUp },
  { id: "employees", label: "Employees", icon: Users },
  { id: "rank", label: "Rank", icon: Trophy },
];

const TIME_RANGES = ["1H", "1D", "1W", "1M", "3M", "6M", "1Y", "3Y", "5Y", "MAX"];

const RANGE_EXPLANATIONS = {
  "1H": {
    title: "Hourly data unavailable",
    desc: "Statutory annual accounts are submitted annually to Regnskapsregisteret under Regnskapsloven (NGAAP). Intraday or hourly performance tracking is not recorded for certified company filings.",
  },
  "1D": {
    title: "Daily historical data unavailable",
    desc: "Daily accounting records are not compiled by the national registry. Corporate filings are certified on an annual fiscal year basis.",
  },
  "1W": {
    title: "Weekly historical data unavailable",
    desc: "Weekly accounting records are not filed with Brønnøysundregistrene. Certified reporting occurs per annual reporting period.",
  },
  "1M": {
    title: "Monthly historical data unavailable",
    desc: "Monthly interim statements are not on record for this enterprise. Regnskapsregisteret maintains verified annual financial accounts.",
  },
  "3M": {
    title: "3-month historical data unavailable",
    desc: "Quarterly interim financial statements are not available in the public registry for this reporting period.",
  },
  "6M": {
    title: "6-month historical data unavailable",
    desc: "Semi-annual financial statements are not on file with Regnskapsregisteret for this reporting period.",
  },
};

export default function PerformanceGraph({
  orgNumber,
  companyName = null,
  compact = false,
  hideKpis = false,
  latestFinancial = null,
  company = null,
}) {
  const svgRef = useRef(null);
  const wrapperRef = useRef(null);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeMetricTab, setActiveMetricTab] = useState("revenue");
  const [range, setRange] = useState("MAX");
  const [tooltip, setTooltip] = useState(null);
  const [dimensions, setDimensions] = useState({ width: 480, height: compact ? 60 : 200 });

  // In-memory cache to avoid repeated requests for the same organization
  const cacheRef = useRef(new Map());

  const loadData = useCallback(() => {
    if (!orgNumber) return;
    if (cacheRef.current.has(orgNumber)) {
      setData(cacheRef.current.get(orgNumber));
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    fetchPerformanceSeries(orgNumber)
      .then((d) => {
        cacheRef.current.set(orgNumber, d);
        setData(d);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message || "Failed to load historical data");
        setLoading(false);
      });
  }, [orgNumber]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Reset metric tab when org changes
  useEffect(() => {
    setActiveMetricTab("revenue");
    setRange("MAX");
    setTooltip(null);
  }, [orgNumber]);

  // Handle resize
  useEffect(() => {
    if (!wrapperRef.current) return;
    const obs = new ResizeObserver(([entry]) => {
      const w = entry.contentRect.width;
      setDimensions({ width: w || 480, height: compact ? 60 : 200 });
    });
    obs.observe(wrapperRef.current);
    return () => obs.disconnect();
  }, [compact]);

  const isSubAnnual = ["1H", "1D", "1W", "1M", "3M", "6M"].includes(range);
  const series = data?.series || [];
  const latestPoint = series.length > 0 ? series[series.length - 1] : null;
  const availableMetrics = data?.available_metrics || {};

  // Filter series based on selected range (annual records only)
  const filteredSeries = useMemo(() => {
    if (isSubAnnual) return [];
    if (range === "1Y") return series.slice(-1);
    if (range === "3Y") return series.slice(-3);
    if (range === "5Y") return series.slice(-5);
    return series; // MAX
  }, [series, range, isSubAnnual]);

  // Extract value by active metric tab
  const getMetricVal = useCallback((d) => {
    if (activeMetricTab === "profit") return d.operating_profit ?? null;
    if (activeMetricTab === "employees") return d.employee_count ?? null;
    if (activeMetricTab === "rank") return d.rank ?? null;
    return d.revenue ?? null;
  }, [activeMetricTab]);

  // Filter to valid chart points with data for the active metric
  const chartPoints = useMemo(() => {
    return filteredSeries.filter(d => getMetricVal(d) !== null && getMetricVal(d) !== undefined);
  }, [filteredSeries, getMetricVal]);

  const hasChartData = chartPoints.length > 0;

  // Draw chart for all valid series points (both single-year and multi-year)
  useEffect(() => {
    if (!hasChartData || !svgRef.current || !data) return;

    const { width, height } = dimensions;
    const margin = compact
      ? { top: 4, right: 4, bottom: 4, left: 4 }
      : { top: 16, right: 20, bottom: 28, left: 58 };

    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;
    if (innerW <= 0 || innerH <= 0) return;

    const currency = data.currency || "NOK";
    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();

    // Gradients
    const defs = svg.append("defs");

    const blueGrad = defs.append("linearGradient")
      .attr("id", `perf-grad-blue-${orgNumber}`)
      .attr("x1", "0%").attr("y1", "0%")
      .attr("x2", "0%").attr("y2", "100%");
    blueGrad.append("stop").attr("offset", "0%").attr("stop-color", "#2563EB").attr("stop-opacity", 0.28);
    blueGrad.append("stop").attr("offset", "100%").attr("stop-color", "#2563EB").attr("stop-opacity", 0.02);

    const greenGrad = defs.append("linearGradient")
      .attr("id", `perf-grad-green-${orgNumber}`)
      .attr("x1", "0%").attr("y1", "0%")
      .attr("x2", "0%").attr("y2", "100%");
    greenGrad.append("stop").attr("offset", "0%").attr("stop-color", "#16A34A").attr("stop-opacity", 0.28);
    greenGrad.append("stop").attr("offset", "100%").attr("stop-color", "#16A34A").attr("stop-opacity", 0.02);

    const purpleGrad = defs.append("linearGradient")
      .attr("id", `perf-grad-purple-${orgNumber}`)
      .attr("x1", "0%").attr("y1", "0%")
      .attr("x2", "0%").attr("y2", "100%");
    purpleGrad.append("stop").attr("offset", "0%").attr("stop-color", "#7C3AED").attr("stop-opacity", 0.28);
    purpleGrad.append("stop").attr("offset", "100%").attr("stop-color", "#7C3AED").attr("stop-opacity", 0.02);

    const amberGrad = defs.append("linearGradient")
      .attr("id", `perf-grad-amber-${orgNumber}`)
      .attr("x1", "0%").attr("y1", "0%")
      .attr("x2", "0%").attr("y2", "100%");
    amberGrad.append("stop").attr("offset", "0%").attr("stop-color", "#D97706").attr("stop-opacity", 0.28);
    amberGrad.append("stop").attr("offset", "100%").attr("stop-color", "#D97706").attr("stop-opacity", 0.02);

    const isRank = activeMetricTab === "rank";
    const isProfit = activeMetricTab === "profit";
    const isEmployees = activeMetricTab === "employees";
    const strokeColor = isRank ? "#7C3AED" : isProfit ? "#16A34A" : isEmployees ? "#D97706" : "#2563EB";
    const fillGrad = isRank ? `url(#perf-grad-purple-${orgNumber})` : isProfit ? `url(#perf-grad-green-${orgNumber})` : isEmployees ? `url(#perf-grad-amber-${orgNumber})` : `url(#perf-grad-blue-${orgNumber})`;

    const isSingle = chartPoints.length === 1;
    const years = chartPoints.map(d => d.financial_year);
    const minYear = d3.min(years);
    const maxYear = d3.max(years);

    // X Scale: centered domain if single point, otherwise range from minYear to maxYear
    const xScale = d3.scaleLinear()
      .domain(isSingle ? [minYear - 1, maxYear + 1] : minYear === maxYear ? [minYear - 1, maxYear + 1] : [minYear, maxYear])
      .range([0, innerW]);

    const vals = chartPoints.map(getMetricVal).filter(v => v !== null && v !== undefined);
    let minVal = d3.min(vals) ?? 0;
    let maxVal = d3.max(vals) ?? 1;

    if (isRank) {
      // Rank: lower is better, invert axis
      minVal = Math.max(1, minVal);
    } else {
      minVal = Math.min(0, minVal);
      if (minVal === maxVal) maxVal = minVal + Math.max(Math.abs(minVal) * 0.15, 1);
    }

    const pad = (maxVal - minVal) * 0.18 || 10;
    const yScale = d3.scaleLinear()
      .domain(isRank ? [maxVal + Math.max(2, (maxVal - minVal) * 0.1), Math.max(1, minVal - 1)] : [minVal - (minVal < 0 ? pad : 0), maxVal + pad])
      .range([innerH, 0]);

    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    // Grid lines
    if (!compact) {
      const gridLines = g.append("g").attr("class", "perf-grid-y");
      const yTicks = yScale.ticks(4);
      yTicks.forEach(tick => {
        gridLines.append("line")
          .attr("x1", 0).attr("x2", innerW)
          .attr("y1", yScale(tick)).attr("y2", yScale(tick))
          .attr("stroke", "var(--border-subtle, #E5E7EB)")
          .attr("stroke-dasharray", "3,3")
          .attr("stroke-width", 1)
          .attr("opacity", 0.8);
      });
      g.select(".domain").remove();
    }

    if (isSingle) {
      // ── ACCURATE SINGLE-YEAR DATA POINT PLOT ──
      const pt = chartPoints[0];
      const cx = xScale(pt.financial_year);
      const val = getMetricVal(pt);
      const cy = yScale(val ?? 0);

      // Horizontal dashed guideline across graph canvas
      g.append("line")
        .attr("x1", 0).attr("x2", innerW)
        .attr("y1", cy).attr("y2", cy)
        .attr("stroke", strokeColor)
        .attr("stroke-dasharray", "4,4")
        .attr("stroke-width", 1.2)
        .attr("opacity", 0.45);

      // Area fill shading underneath the level
      g.append("rect")
        .attr("x", 0).attr("y", cy)
        .attr("width", innerW).attr("height", Math.max(0, innerH - cy))
        .attr("fill", fillGrad)
        .attr("opacity", 0.35);

      // Concentric halo rings
      g.append("circle")
        .attr("cx", cx).attr("cy", cy).attr("r", 18)
        .attr("fill", strokeColor).attr("opacity", 0.12);
      g.append("circle")
        .attr("cx", cx).attr("cy", cy).attr("r", 8)
        .attr("fill", strokeColor).attr("opacity", 0.25);
      g.append("circle")
        .attr("cx", cx).attr("cy", cy).attr("r", 4.5)
        .attr("fill", "#FFFFFF")
        .attr("stroke", strokeColor)
        .attr("stroke-width", 2.5);

      // Interactive hit area
      g.append("circle")
        .attr("cx", cx).attr("cy", cy).attr("r", 25)
        .attr("fill", "transparent")
        .style("cursor", "crosshair")
        .on("mouseenter", () => {
          setTooltip({
            x: cx + margin.left,
            y: cy + margin.top,
            year: pt.financial_year,
            value: val,
            currency: pt.currency || currency,
            metric: activeMetricTab,
            diffPct: null,
            prevVal: null,
            rank: pt.rank,
            revenue: pt.revenue,
            profit: pt.operating_profit,
          });
        })
        .on("mouseleave", () => setTooltip(null));

      // Value callout pill badge above the plotted point
      const textStr = isRank ? `#${val}` : isEmployees ? `${Number(val).toLocaleString()} Staff` : fmtValue(val, pt.currency || currency);
      const pillW = Math.max(textStr.length * 7 + 16, 75);
      const pillY = Math.max(cy - 22, 10);
      const badgeG = g.append("g").attr("transform", `translate(${cx}, ${pillY})`);
      badgeG.append("rect")
        .attr("x", -pillW / 2).attr("y", -11)
        .attr("width", pillW).attr("height", 20)
        .attr("rx", 5)
        .attr("fill", "var(--bg-tertiary, #F8FAFC)")
        .attr("stroke", strokeColor)
        .attr("stroke-width", 1.2);
      badgeG.append("text")
        .attr("x", 0).attr("y", 3)
        .attr("text-anchor", "middle")
        .attr("fill", "var(--text-primary, #0F172A)")
        .attr("font-size", "10px")
        .attr("font-weight", "700")
        .attr("font-family", "var(--font-mono, monospace)")
        .text(textStr);

    } else {
      // ── MULTI-YEAR CONNECTED LINE & AREA PLOT ──
      const areaGen = d3.area()
        .x((d) => xScale(d.financial_year))
        .y0(innerH)
        .y1((d) => yScale(getMetricVal(d) ?? 0))
        .curve(d3.curveMonotoneX);

      g.append("path")
        .datum(chartPoints)
        .attr("fill", fillGrad)
        .attr("d", areaGen);

      const lineGen = d3.line()
        .x((d) => xScale(d.financial_year))
        .y((d) => yScale(getMetricVal(d) ?? 0))
        .curve(d3.curveMonotoneX);

      g.append("path")
        .datum(chartPoints)
        .attr("fill", "none")
        .attr("stroke", strokeColor)
        .attr("stroke-width", 2.2)
        .attr("d", lineGen);

      // Data dots and hit areas
      chartPoints.forEach((pt, idx) => {
        const cx = xScale(pt.financial_year);
        const cy = yScale(getMetricVal(pt) ?? 0);

        g.append("circle")
          .attr("cx", cx).attr("cy", cy).attr("r", 3.5)
          .attr("fill", "#FFFFFF")
          .attr("stroke", strokeColor)
          .attr("stroke-width", 2);

        // Mouseover hit area
        g.append("circle")
          .attr("cx", cx).attr("cy", cy).attr("r", 16)
          .attr("fill", "transparent")
          .style("cursor", "crosshair")
          .on("mouseenter", () => {
            const prev = idx > 0 ? chartPoints[idx - 1] : null;
            const currVal = getMetricVal(pt);
            const prevVal = prev ? getMetricVal(prev) : null;
            const diffPct = prevVal != null && Math.abs(prevVal) > 0
              ? (((currVal - prevVal) / Math.abs(prevVal)) * 100).toFixed(1)
              : null;

            setTooltip({
              x: cx + margin.left,
              y: cy + margin.top,
              year: pt.financial_year,
              value: currVal,
              currency: pt.currency || currency,
              metric: activeMetricTab,
              diffPct,
              prevVal,
              rank: pt.rank,
              revenue: pt.revenue,
              profit: pt.operating_profit,
            });
          })
          .on("mouseleave", () => setTooltip(null));
      });
    }

    // Axes
    if (!compact) {
      const uniqueYears = isSingle ? [minYear] : Array.from(new Set(years)).sort((a, b) => a - b);
      const xAxis = d3.axisBottom(xScale)
        .tickValues(uniqueYears)
        .tickFormat(d3.format("d"));

      g.append("g")
        .attr("transform", `translate(0,${innerH})`)
        .call(xAxis)
        .call(g => g.select(".domain").attr("stroke", "var(--border-subtle, #E5E7EB)"))
        .selectAll("text")
        .attr("fill", "var(--text-muted, #64748B)")
        .attr("font-size", "10px")
        .attr("font-family", "var(--font-mono, monospace)");

      const yAxis = d3.axisLeft(yScale)
        .ticks(4)
        .tickFormat((v) => {
          if (isRank) return `#${Math.round(v)}`;
          if (isEmployees) return Math.round(v).toLocaleString();
          return fmtShort(v);
        });

      g.append("g")
        .call(yAxis)
        .call(g => g.select(".domain").remove())
        .selectAll("text")
        .attr("fill", "var(--text-muted, #64748B)")
        .attr("font-size", "9px")
        .attr("font-family", "var(--font-mono, monospace)");
    }
  }, [hasChartData, chartPoints, dimensions, compact, activeMetricTab, data, getMetricVal, orgNumber]);

  const displayName = companyName || company?.name || data?.company_name || "Company";
  const currency = latestPoint?.currency || data?.currency || latestFinancial?.currency || "NOK";
  const latestRev = latestPoint?.revenue ?? latestFinancial?.revenue;
  const latestProf = latestPoint?.operating_profit ?? latestFinancial?.operating_profit;
  const latestEmp = data?.employee_count ?? company?.employee_count ?? latestPoint?.employee_count ?? null;
  const latestRank = latestPoint?.rank ?? null;
  const latestYear = latestPoint?.financial_year ?? latestFinancial?.financial_year;
  const retrievedAt = latestPoint?.retrieved_at || latestFinancial?.retrieved_at;
  const yoyGrowth = data?.yoy_revenue_growth;

  // Rank movement: compare last two ranking snapshots
  const rankMovement = useMemo(() => {
    const rankPoints = series.filter(s => s.rank != null);
    if (rankPoints.length < 2) return null;
    const curr = rankPoints[rankPoints.length - 1].rank;
    const prev = rankPoints[rankPoints.length - 2].rank;
    return prev - curr; // positive = improved (rank went down numerically)
  }, [series]);

  if (loading) {
    return (
      <div className="perf-module-card">
        <div className="perf-loading-compact">
          <Activity className="spin" size={14} color="var(--accent-blue)" />
          <span>Loading historical data...</span>
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="perf-module-card">
        <div className="perf-error-compact" style={{ flexDirection: "column", gap: "8px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <AlertCircle size={14} color="var(--accent-rose, #DC2626)" />
            <span>Unable to load historical data.</span>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-xs"
            onClick={loadData}
            style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}
          >
            <RefreshCw size={11} /> Retry
          </button>
        </div>
      </div>
    );
  }

  if (!data && !loading) {
    return (
      <div className="perf-module-card">
        <div className="perf-nodata-state">
          <Info size={14} color="var(--text-muted)" />
          <span>Historical data unavailable</span>
        </div>
      </div>
    );
  }

  return (
    <div className="perf-module-card" ref={wrapperRef}>
      {/* 1. Header: Section title/subtitle & Company entity */}
      <div className="perf-module-header">
        <div className="perf-header-titles">
          <div className="perf-title-tag">
            <BarChart2 size={13} className="perf-title-icon" aria-hidden="true" />
            <span className="perf-title-text">FINANCIAL PERFORMANCE HISTORY</span>
          </div>
          <div className="perf-subtitle-text">
            Financial performance across available reporting years
          </div>
        </div>

        <div className="perf-header-entity">
          <div className="perf-entity-name" title={displayName}>
            {displayName}
          </div>
          <div className="perf-entity-org font-mono">
            Org. {orgNumber}
          </div>
        </div>
      </div>

      {/* 2. KPI Summary Cards */}
      {!hideKpis && (
        <div className="perf-kpi-summary-row">
          {/* Revenue */}
          <div className="perf-kpi-pill">
            <div className="perf-kpi-pill-top">
              <DollarSign size={10} color="var(--accent-emerald)" aria-hidden="true" />
              <span className="perf-kpi-label">REVENUE</span>
            </div>
            <span className="perf-kpi-value font-mono">
              {latestRev != null ? formatCurrency(latestRev, currency) : "—"}
            </span>
            <span className="perf-kpi-pill-sub">
              Annual operating revenue · {latestYear ? `FY ${latestYear}` : "—"}
            </span>
          </div>

          {/* Operating Profit */}
          <div className="perf-kpi-pill">
            <div className="perf-kpi-pill-top">
              <TrendingUp size={10} color="var(--accent-blue)" aria-hidden="true" />
              <span className="perf-kpi-label">OP. PROFIT</span>
            </div>
            <span className={`perf-kpi-value font-mono ${(latestProf ?? 0) >= 0 ? "pos" : "neg"}`}>
              {latestProf != null ? formatCurrency(latestProf, currency) : "—"}
            </span>
            <span className="perf-kpi-pill-sub">
              {latestProf != null
                ? (latestRev && latestRev > 0 ? `${((latestProf / latestRev) * 100).toFixed(1)}% margin` : "Operating result")
                : "Operating result"}
            </span>
          </div>

          {/* Revenue Growth */}
          <div className="perf-kpi-pill">
            <div className="perf-kpi-pill-top">
              {yoyGrowth != null
                ? (yoyGrowth >= 0
                    ? <ArrowUpRight size={10} color="var(--accent-emerald)" aria-hidden="true" />
                    : <ArrowDownRight size={10} color="var(--accent-rose)" aria-hidden="true" />)
                : <Minus size={10} color="var(--text-muted)" aria-hidden="true" />
              }
              <span className="perf-kpi-label">GROWTH</span>
            </div>
            <span className={`perf-kpi-value font-mono ${yoyGrowth != null ? (yoyGrowth >= 0 ? "pos" : "neg") : ""}`}>
              {yoyGrowth != null
                ? `${yoyGrowth >= 0 ? "+" : ""}${yoyGrowth.toFixed(1)}%`
                : "Unavailable"}
            </span>
            <span className="perf-kpi-pill-sub">Year-over-year revenue</span>
          </div>

          {/* Employees */}
          <div className="perf-kpi-pill">
            <div className="perf-kpi-pill-top">
              <Users size={10} color="var(--accent-purple)" aria-hidden="true" />
              <span className="perf-kpi-label">EMPLOYEES</span>
            </div>
            <span className="perf-kpi-value font-mono">
              {latestEmp != null ? Number(latestEmp).toLocaleString("no-NO") : "—"}
            </span>
            <span className="perf-kpi-pill-sub">Registered staff count</span>
          </div>

          {/* National Rank */}
          <div className="perf-kpi-pill">
            <div className="perf-kpi-pill-top">
              <Trophy size={10} color="var(--accent-amber)" aria-hidden="true" />
              <span className="perf-kpi-label">NAT. RANK</span>
            </div>
            <span className="perf-kpi-value font-mono">
              {latestRank != null ? `#${latestRank}` : "—"}
            </span>
            <span className="perf-kpi-pill-sub">National revenue rank</span>
          </div>

          {/* Rank Movement */}
          <div className="perf-kpi-pill">
            <div className="perf-kpi-pill-top">
              {rankMovement != null
                ? (rankMovement > 0
                    ? <ArrowUpRight size={10} color="var(--accent-emerald)" />
                    : rankMovement < 0
                    ? <ArrowDownRight size={10} color="var(--accent-rose)" />
                    : <Minus size={10} color="var(--text-muted)" />)
                : <Minus size={10} color="var(--text-muted)" aria-hidden="true" />
              }
              <span className="perf-kpi-label">RANK MOVE</span>
            </div>
            <span className={`perf-kpi-value font-mono ${rankMovement != null ? (rankMovement > 0 ? "pos" : rankMovement < 0 ? "neg" : "") : ""}`}>
              {rankMovement != null
                ? (rankMovement > 0 ? `+${rankMovement}` : rankMovement < 0 ? `${rankMovement}` : "Unchanged")
                : "Unavailable"}
            </span>
            <span className="perf-kpi-pill-sub">Position change</span>
          </div>

          {/* Fiscal Year */}
          <div className="perf-kpi-pill">
            <div className="perf-kpi-pill-top">
              <Activity size={10} color="var(--accent-cyan)" aria-hidden="true" />
              <span className="perf-kpi-label">FISCAL YEAR</span>
            </div>
            <span className="perf-kpi-value font-mono">
              {latestYear != null ? `FY ${latestYear}` : "—"}
            </span>
            <span className="perf-kpi-pill-sub">{data?.data_points ?? 0} year{data?.data_points !== 1 ? "s" : ""} on file</span>
          </div>
        </div>
      )}

      {/* 3. Metric Tabs */}
      <div className="perf-metric-tabs-row" role="tablist" aria-label="Metric Selection">
        {METRIC_TABS.map((tab) => {
          const IconComponent = tab.icon;
          const isActive = activeMetricTab === tab.id;
          const isAvailable = availableMetrics[tab.id] !== false;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`perf-tab-${tab.id}-${orgNumber}`}
              aria-selected={isActive}
              className={`perf-metric-tab-btn ${isActive ? "active" : ""} ${!isAvailable ? "unavailable" : ""}`}
              onClick={() => setActiveMetricTab(tab.id)}
              title={!isAvailable ? `No ${tab.label.toLowerCase()} data available` : `View ${tab.label} chart`}
            >
              <IconComponent size={12} className="perf-tab-icon" aria-hidden="true" />
              <span className="perf-tab-label">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 4. Time-range selector */}
      <div className="perf-time-range-bar" role="toolbar" aria-label="Time range selector">
        {TIME_RANGES.map((r, idx, arr) => {
          const isActive = range === r;
          const isSub = ["1H", "1D", "1W", "1M", "3M", "6M"].includes(r);
          return (
            <React.Fragment key={r}>
              <button
                type="button"
                id={`perf-range-${r}-${orgNumber}`}
                className={`perf-range-pill-btn ${isActive ? "active" : ""}`}
                onClick={() => setRange(r)}
                title={isSub ? "Statutory accounts are filed annually (NGAAP)" : `View ${r} historical range`}
              >
                {r}
              </button>
              {idx < arr.length - 1 && <span className="perf-range-pipe" aria-hidden="true">|</span>}
            </React.Fragment>
          );
        })}
      </div>

      {/* 5. Chart Body or State */}
      {isSubAnnual ? (
        /* Granular Range Unavailable State */
        <div className="perf-unavailable-container">
          <div className="perf-unavailable-badge">
            <Info size={13} className="perf-unavailable-icon" aria-hidden="true" />
            <span className="perf-unavailable-title">{RANGE_EXPLANATIONS[range]?.title}</span>
          </div>
          <p className="perf-unavailable-desc">
            {RANGE_EXPLANATIONS[range]?.desc}
          </p>
          <div className="perf-unavailable-meta">
            Showing verified annual accounts for <strong>FY {latestYear || "Latest Available"}</strong>.
          </div>
        </div>
      ) : !hasChartData ? (
        /* No data for selected metric */
        <div className="perf-unavailable-container">
          <div className="perf-unavailable-badge">
            <AlertCircle size={13} className="perf-unavailable-icon" aria-hidden="true" />
            <span className="perf-unavailable-title">
              No data available for this metric
            </span>
          </div>
          <p className="perf-unavailable-desc">
            {activeMetricTab === "employees"
              ? "Employee count not on file with Brønnøysundregistrene for this organization."
              : activeMetricTab === "rank"
              ? "National ranking data not available for this reporting period."
              : activeMetricTab === "profit"
              ? "Operating profit not recorded in the statutory financial filing."
              : "Revenue data not available for the selected period."}
          </p>
        </div>
      ) : (
        /* Unified D3 Chart for 1 or more years */
        <div className="perf-chart-wrap" style={{ position: "relative" }}>
          <svg
            ref={svgRef}
            width="100%"
            height={dimensions.height}
            style={{ overflow: "visible", display: "block" }}
          />

          {/* Hover Tooltip */}
          {tooltip && (
            <div
              className="perf-chart-tooltip"
              style={{
                left: Math.min(tooltip.x + 10, dimensions.width - 170),
                top: Math.max(tooltip.y - 65, 6),
              }}
            >
              <div className="tooltip-year font-mono">{tooltip.year} Fiscal Year</div>
              <div className="tooltip-line">
                <span>
                  {tooltip.metric === "rank" ? "Rank:" :
                   tooltip.metric === "employees" ? "Employees:" :
                   tooltip.metric === "profit" ? "Op. Profit:" :
                   "Revenue:"}
                </span>
                <strong className="font-mono">
                  {tooltip.metric === "rank"
                    ? (tooltip.value != null ? `#${tooltip.value}` : "N/A")
                    : tooltip.metric === "employees"
                    ? (tooltip.value != null ? Number(tooltip.value).toLocaleString("no-NO") : "N/A")
                    : fmtValue(tooltip.value, tooltip.currency)}
                </strong>
              </div>
              {tooltip.diffPct !== null && tooltip.diffPct !== undefined && (
                <div className="tooltip-line">
                  <span>YoY Change:</span>
                  <strong className={`font-mono ${Number(tooltip.diffPct) >= 0 ? "pos" : "neg"}`}>
                    {Number(tooltip.diffPct) >= 0 ? `+${tooltip.diffPct}%` : `${tooltip.diffPct}%`}
                  </strong>
                </div>
              )}
            </div>
          )}

          {chartPoints.length === 1 && (
            <div className="perf-single-year-caption">
              <span>● Statutory annual accounts on file for <strong>FY {chartPoints[0].financial_year}</strong>. Subsequent certified filings will form a multi-year trajectory.</span>
            </div>
          )}
        </div>
      )}

      {/* 6. Statutory Metadata Strip */}
      <div className="perf-audit-strip">
        <span className="perf-audit-item">
          <strong>Latest Filing:</strong> {latestYear ? `FY ${latestYear}` : "—"}
        </span>
        <span className="perf-audit-sep">·</span>
        <span className="perf-audit-item">
          <strong>Source:</strong> Regnskapsregisteret
        </span>
        <span className="perf-audit-sep">·</span>
        <span className="perf-audit-item">
          <strong>Currency:</strong> {currency}
        </span>
        {retrievedAt && (
          <>
            <span className="perf-audit-sep">·</span>
            <span className="perf-audit-item">
              <strong>Verified:</strong> {new Date(retrievedAt).toLocaleDateString("no-NO")}
            </span>
          </>
        )}
      </div>
    </div>
  );
}
