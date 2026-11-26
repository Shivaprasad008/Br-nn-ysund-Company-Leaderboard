/**
 * CompanyPerformanceChart — Stock-style company financial performance chart.
 *
 * Professional financial visualization showing:
 * - Dynamic stock-dashboard scaling (fixes the flat-line problem)
 * - Clean section header: Title, Subtitle, Company Name, Org Number properly aligned
 * - KPI summary cards: Latest Value, Previous Period Comparison, Absolute & Percentage Change, Fiscal Year
 * - Metric tabs: [ Revenue ] [ Operating Profit ] [ Employees ] [ Ranking ] with SVG icons
 * - Complete time-range selector: 1H | 1D | 1W | 1M | 3M | 6M | 1Y | 3Y | 5Y | MAX
 * - Range-specific grounded unavailable states (no fake intraday/monthly data)
 * - Multi-year state: Interactive D3 line & area chart with hover tooltip and crosshair
 * - Single-year state: Accurately plots the single observation point with horizontal guideline, halo, and callout badge
 * - Clear messages when records are missing for a metric
 * - Statutory audit footnote: source, accounting standard (NGAAP), currency, and verified timestamp
 */
import React, { useEffect, useRef, useState, useMemo, useCallback } from "react";
import * as d3 from "d3";
import { fetchFinancialHistory, formatCurrency } from "@/api";
import {
  TrendingUp, BarChart2, Users, Trophy, DollarSign,
  Activity, Info, AlertCircle, RefreshCw, ArrowUpRight, ArrowDownRight, Minus
} from "lucide-react";
import "./PerformanceGraph.css";

function fmtValue(v, currency = "NOK") {
  if (v == null) return "Not Available";
  const abs = Math.abs(v);
  const curr = currency ? ` ${currency}` : "";
  if (abs >= 1e9) return `${(v / 1e9).toFixed(2)}B${curr}`;
  if (abs >= 1e6) return `${(v / 1e6).toFixed(1)}M${curr}`;
  if (abs >= 1e3) return `${(v / 1e3).toFixed(0)}K${curr}`;
  return `${Number(v).toLocaleString("no-NO")}${curr}`;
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
  { id: "profit", label: "Operating Profit", icon: TrendingUp },
  { id: "employees", label: "Employees", icon: Users },
  { id: "rank", label: "Ranking", icon: Trophy },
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

export default function CompanyPerformanceChart({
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
  const [dimensions, setDimensions] = useState({ width: 480, height: compact ? 60 : 210 });

  // In-memory cache keyed by orgNumber + metric to avoid duplicate network fetches
  const cacheRef = useRef(new Map());

  const loadData = useCallback(() => {
    if (!orgNumber) return;
    const cacheKey = `${orgNumber}_${activeMetricTab}_${range}`;
    if (cacheRef.current.has(cacheKey)) {
      setData(cacheRef.current.get(cacheKey));
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    fetchFinancialHistory(orgNumber, { metric: activeMetricTab, range })
      .then((d) => {
        cacheRef.current.set(cacheKey, d);
        setData(d);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message || "Failed to load historical financial data");
        setLoading(false);
      });
  }, [orgNumber, activeMetricTab, range]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Reset parameters when org changes
  useEffect(() => {
    setActiveMetricTab("revenue");
    setRange("MAX");
    setTooltip(null);
  }, [orgNumber]);

  // Responsive dimension tracking
  useEffect(() => {
    if (!wrapperRef.current) return;
    const obs = new ResizeObserver(([entry]) => {
      const w = entry.contentRect.width;
      setDimensions({ width: w || 480, height: compact ? 60 : 210 });
    });
    obs.observe(wrapperRef.current);
    return () => obs.disconnect();
  }, [compact]);

  const series = data?.series || [];
  const latestPoint = series.length > 0 ? series[series.length - 1] : null;
  const availableMetrics = data?.available_metrics || {};

  // Extract metric value function
  const getMetricVal = useCallback((d) => {
    if (activeMetricTab === "profit") return d.operating_profit ?? d.value ?? null;
    if (activeMetricTab === "employees") return d.employee_count ?? d.value ?? null;
    if (activeMetricTab === "rank") return d.rank ?? d.value ?? null;
    return d.revenue ?? d.value ?? null;
  }, [activeMetricTab]);

  // Points that have valid numeric values for the selected metric in the current view
  const chartPoints = useMemo(() => {
    return series.filter(d => getMetricVal(d) !== null && getMetricVal(d) !== undefined);
  }, [series, getMetricVal]);

  const hasChartData = chartPoints.length > 0;
  const isSingle = chartPoints.length === 1;

  // Comparison metrics computed from active chart series and backend responses
  const comparison = useMemo(() => {
    if (!chartPoints || chartPoints.length === 0) {
      return { latest: null, prev: null, absDiff: null, pctDiff: null };
    }
    const latestPt = chartPoints[chartPoints.length - 1];
    const prevPt = chartPoints.length >= 2 ? chartPoints[0] : null;
    const latestVal = getMetricVal(latestPt);
    const prevVal = prevPt ? getMetricVal(prevPt) : null;

    let absDiff = data?.absolute_change != null ? data.absolute_change : null;
    let pctDiff = data?.percentage_change != null ? data.percentage_change : null;
    if (absDiff == null && latestVal != null && prevVal != null) {
      absDiff = latestVal - prevVal;
      if (Math.abs(prevVal) > 0) {
        pctDiff = ((absDiff / Math.abs(prevVal)) * 100);
      }
    }
    return {
      latest: latestVal,
      prev: prevVal,
      latestYear: latestPt.financial_year,
      prevYear: prevPt ? prevPt.financial_year : null,
      latestPeriod: latestPt.period_label || latestPt.financial_year,
      prevPeriod: prevPt ? (prevPt.period_label || prevPt.financial_year) : null,
      absDiff,
      pctDiff,
      currency: latestPt.currency || data?.currency || "NOK",
    };
  }, [chartPoints, getMetricVal, data]);

  // Hero display banner for active metric
  const heroDisplay = useMemo(() => {
    const isRank = activeMetricTab === "rank";
    const isEmployees = activeMetricTab === "employees";
    const isProfit = activeMetricTab === "profit";
    const isRevenue = activeMetricTab === "revenue";

    const curr = data?.currency || "NOK";
    const latestVal = comparison.latest;
    const prevVal = comparison.prev;
    const absDiff = comparison.absDiff;
    const pctDiff = comparison.pctDiff;
    const latestYear = comparison.latestYear || latestPoint?.financial_year;
    const prevYear = comparison.prevYear;

    if (latestVal == null) {
      return {
        label: isRevenue ? "ANNUAL REVENUE" : isProfit ? "OPERATING PROFIT" : isEmployees ? "REGISTERED EMPLOYEES" : "NATIONAL RANK",
        value: "Not on file",
        badge: null,
        period: latestYear ? `FY ${latestYear}` : "Latest Statutory Filing",
      };
    }

    let formattedVal;
    if (isRank) {
      formattedVal = `#${latestVal}`;
    } else if (isEmployees) {
      formattedVal = Number(latestVal).toLocaleString("no-NO");
    } else {
      formattedVal = formatCurrency(latestVal, curr);
    }

    let badge = null;
    const rangeTag = range === "MAX" ? "All Time" : range;
    if (isRank) {
      if (prevVal != null && absDiff != null) {
        const move = prevVal - latestVal;
        if (move > 0) {
          badge = <span className="perf-badge-diff pos"><ArrowUpRight size={11} /> +{move} pos ({rangeTag})</span>;
        } else if (move < 0) {
          badge = <span className="perf-badge-diff neg"><ArrowDownRight size={11} /> {move} pos ({rangeTag})</span>;
        } else {
          badge = <span className="perf-badge-diff neutral"><Minus size={11} /> Unchanged ({rangeTag})</span>;
        }
      } else {
        badge = <span className="perf-badge-diff neutral">FY {latestYear} Rank</span>;
      }
    } else if (isEmployees) {
      if (absDiff != null) {
        if (absDiff > 0) {
          badge = <span className="perf-badge-diff pos"><ArrowUpRight size={11} /> +{absDiff} staff ({pctDiff ? `+${pctDiff.toFixed(1)}%` : ""}) ({rangeTag})</span>;
        } else if (absDiff < 0) {
          badge = <span className="perf-badge-diff neg"><ArrowDownRight size={11} /> {absDiff} staff ({pctDiff ? `${pctDiff.toFixed(1)}%` : ""}) ({rangeTag})</span>;
        } else {
          badge = <span className="perf-badge-diff neutral"><Minus size={11} /> Unchanged ({rangeTag})</span>;
        }
      } else {
        badge = <span className="perf-badge-diff neutral">Official Staff Count</span>;
      }
    } else {
      // Revenue or Profit
      if (absDiff != null && prevVal != null) {
        if (absDiff > 0) {
          badge = <span className="perf-badge-diff pos"><ArrowUpRight size={11} /> +{fmtShort(absDiff)} {curr} {pctDiff != null ? `(+${pctDiff.toFixed(1)}%)` : ""} ({rangeTag})</span>;
        } else if (absDiff < 0) {
          badge = <span className="perf-badge-diff neg"><ArrowDownRight size={11} /> {fmtShort(absDiff)} {curr} {pctDiff != null ? `(${pctDiff.toFixed(1)}%)` : ""} ({rangeTag})</span>;
        } else {
          badge = <span className="perf-badge-diff neutral"><Minus size={11} /> 0.0% ({rangeTag})</span>;
        }
      } else {
        badge = <span className="perf-badge-diff neutral">FY {latestYear} Baseline</span>;
      }
    }

    const metricTitle = isRevenue ? "ANNUAL REVENUE" : isProfit ? "OPERATING PROFIT (EBIT)" : isEmployees ? "REGISTERED STAFF COUNT" : "NATIONAL LEADERBOARD RANK";
    const periodText = latestYear ? `FY ${latestYear}` : "Latest Statutory Filing";

    return {
      label: metricTitle,
      value: formattedVal,
      badge,
      period: periodText,
    };
  }, [activeMetricTab, comparison, latestPoint, data]);

  // D3 Chart Drawing with stock-style dynamic scaling
  useEffect(() => {
    if (!hasChartData || !svgRef.current || !data) return;

    const { width, height } = dimensions;
    const margin = compact
      ? { top: 4, right: 4, bottom: 4, left: 4 }
      : { top: 16, right: 24, bottom: 28, left: 62 };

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
    blueGrad.append("stop").attr("offset", "0%").attr("stop-color", "#2563EB").attr("stop-opacity", 0.32);
    blueGrad.append("stop").attr("offset", "100%").attr("stop-color", "#2563EB").attr("stop-opacity", 0.02);

    const greenGrad = defs.append("linearGradient")
      .attr("id", `perf-grad-green-${orgNumber}`)
      .attr("x1", "0%").attr("y1", "0%")
      .attr("x2", "0%").attr("y2", "100%");
    greenGrad.append("stop").attr("offset", "0%").attr("stop-color", "#16A34A").attr("stop-opacity", 0.32);
    greenGrad.append("stop").attr("offset", "100%").attr("stop-color", "#16A34A").attr("stop-opacity", 0.02);

    const purpleGrad = defs.append("linearGradient")
      .attr("id", `perf-grad-purple-${orgNumber}`)
      .attr("x1", "0%").attr("y1", "0%")
      .attr("x2", "0%").attr("y2", "100%");
    purpleGrad.append("stop").attr("offset", "0%").attr("stop-color", "#7C3AED").attr("stop-opacity", 0.32);
    purpleGrad.append("stop").attr("offset", "100%").attr("stop-color", "#7C3AED").attr("stop-opacity", 0.02);

    const amberGrad = defs.append("linearGradient")
      .attr("id", `perf-grad-amber-${orgNumber}`)
      .attr("x1", "0%").attr("y1", "0%")
      .attr("x2", "0%").attr("y2", "100%");
    amberGrad.append("stop").attr("offset", "0%").attr("stop-color", "#D97706").attr("stop-opacity", 0.32);
    amberGrad.append("stop").attr("offset", "100%").attr("stop-color", "#D97706").attr("stop-opacity", 0.02);

    const isRank = activeMetricTab === "rank";
    const isProfit = activeMetricTab === "profit";
    const isEmployees = activeMetricTab === "employees";
    const strokeColor = isRank ? "#7C3AED" : isProfit ? "#16A34A" : isEmployees ? "#D97706" : "#2563EB";
    const fillGrad = isRank ? `url(#perf-grad-purple-${orgNumber})` : isProfit ? `url(#perf-grad-green-${orgNumber})` : isEmployees ? `url(#perf-grad-amber-${orgNumber})` : `url(#perf-grad-blue-${orgNumber})`;

    // X Scale: index-based scale so points across discrete/continuous time ranges space evenly
    const numPoints = chartPoints.length;
    const xScale = d3.scaleLinear()
      .domain([0, Math.max(1, numPoints - 1)])
      .range(isSingle ? [innerW / 2, innerW / 2] : [0, innerW]);

    const vals = chartPoints.map(getMetricVal).filter(v => v !== null && v !== undefined);
    let minVal = d3.min(vals) ?? 0;
    let maxVal = d3.max(vals) ?? 1;

    // Dynamic stock-style Y scaling:
    // If all values are positive and non-zero, set baseline to minVal with tight padding
    // so the movement is dynamic and clearly readable rather than flattened against zero!
    let yDomain;
    if (isRank) {
      // Invert rank axis: rank #1 at the top
      yDomain = [maxVal + Math.max(2, (maxVal - minVal) * 0.15), Math.max(1, minVal - 1)];
    } else if (isProfit) {
      // Operating profit can be negative or positive: always include zero if near zero
      const absMax = Math.max(Math.abs(minVal), Math.abs(maxVal));
      const pad = absMax * 0.18 || 10;
      yDomain = [Math.min(minVal - pad, 0), Math.max(maxVal + pad, 0)];
    } else {
      // Revenue / Employees: dynamic stock-market range (prevents flat-line appearance)
      const valDiff = maxVal - minVal;
      if (valDiff > 0) {
        const pad = Math.max(valDiff * 0.25, maxVal * 0.05);
        const yMin = Math.max(0, minVal - pad);
        const yMax = maxVal + pad;
        yDomain = [yMin, yMax];
      } else {
        const pad = Math.max(maxVal * 0.15, 10);
        yDomain = [Math.max(0, minVal - pad), maxVal + pad];
      }
    }

    const yScale = d3.scaleLinear().domain(yDomain).range([innerH, 0]);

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
      // ── SINGLE OBSERVATION POINT (Accurately plotted with guide & halo) ──
      const pt = chartPoints[0];
      const cx = innerW / 2;
      const val = getMetricVal(pt);
      const cy = yScale(val ?? 0);

      // Horizontal dashed baseline guideline across canvas
      g.append("line")
        .attr("x1", 0).attr("x2", innerW)
        .attr("y1", cy).attr("y2", cy)
        .attr("stroke", strokeColor)
        .attr("stroke-dasharray", "4,4")
        .attr("stroke-width", 1.2)
        .attr("opacity", 0.45);

      // Area shading underneath guideline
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
      // ── MULTI-POINT CONNECTED LINE & AREA CHART ──
      const areaGen = d3.area()
        .x((d, idx) => xScale(idx))
        .y0(innerH)
        .y1((d) => yScale(getMetricVal(d) ?? 0))
        .curve(d3.curveMonotoneX);

      g.append("path")
        .datum(chartPoints)
        .attr("fill", fillGrad)
        .attr("d", areaGen);

      const lineGen = d3.line()
        .x((d, idx) => xScale(idx))
        .y((d) => yScale(getMetricVal(d) ?? 0))
        .curve(d3.curveMonotoneX);

      g.append("path")
        .datum(chartPoints)
        .attr("fill", "none")
        .attr("stroke", strokeColor)
        .attr("stroke-width", 2.4)
        .attr("d", lineGen);

      // Data dots and hit areas
      chartPoints.forEach((pt, idx) => {
        const cx = xScale(idx);
        const cy = yScale(getMetricVal(pt) ?? 0);

        g.append("circle")
          .attr("cx", cx).attr("cy", cy).attr("r", 3.8)
          .attr("fill", "#FFFFFF")
          .attr("stroke", strokeColor)
          .attr("stroke-width", 2.2);

        // Mouseover hit area
        g.append("circle")
          .attr("cx", cx).attr("cy", cy).attr("r", 18)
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
              periodLabel: pt.period_label || pt.financial_year,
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
      const tickIndices = chartPoints.map((_, i) => i);
      let selectedTicks = tickIndices;
      if (tickIndices.length > 7) {
        const step = Math.ceil((tickIndices.length - 1) / 5);
        selectedTicks = tickIndices.filter(
          (i) => i === 0 || i === tickIndices.length - 1 || i % step === 0
        );
      }

      const xAxis = d3.axisBottom(xScale)
        .tickValues(isSingle ? [0] : selectedTicks)
        .tickFormat((i) => {
          const pt = chartPoints[i];
          if (!pt) return "";
          return pt.period_label || pt.financial_year || "";
        });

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
  }, [hasChartData, chartPoints, dimensions, compact, activeMetricTab, data, getMetricVal, orgNumber, isSingle]);

  const displayName = companyName || company?.name || data?.company_name || "Company";
  const currency = latestPoint?.currency || data?.currency || latestFinancial?.currency || "NOK";
  const latestRev = latestPoint?.revenue ?? latestFinancial?.revenue;
  const latestProf = latestPoint?.operating_profit ?? latestFinancial?.operating_profit;
  const latestEmp = data?.employee_count ?? company?.employee_count ?? latestPoint?.employee_count ?? null;
  const latestRank = latestPoint?.rank ?? null;
  const latestYear = latestPoint?.financial_year ?? latestFinancial?.financial_year;
  const retrievedAt = latestPoint?.retrieved_at || latestFinancial?.retrieved_at;
  const yoyGrowth = data?.yoy_revenue_growth;

  // Rank movement
  const rankMovement = useMemo(() => {
    const rankPoints = series.filter(s => s.rank != null);
    if (rankPoints.length < 2) return null;
    const curr = rankPoints[rankPoints.length - 1].rank;
    const prev = rankPoints[rankPoints.length - 2].rank;
    return prev - curr;
  }, [series]);

  if (loading) {
    return (
      <div className="perf-module-card">
        <div className="perf-loading-compact">
          <Activity className="spin" size={14} color="var(--accent-blue)" />
          <span>Loading verified financial records...</span>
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
            <span>Unable to load historical records.</span>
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
          <span>Historical statutory records unavailable</span>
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
            Verified statutory performance from official accounts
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

      {/* 3b. Active Metric Live Hero Banner (Stock-Dashboard Display) */}
      <div className="perf-metric-hero-banner">
        <div className="perf-hero-left">
          <div className="perf-hero-metric-label">{heroDisplay.label}</div>
          <div className="perf-hero-value-wrap">
            <span className="perf-hero-main-value font-mono">{heroDisplay.value}</span>
            {heroDisplay.badge}
          </div>
        </div>
        <div className="perf-hero-right">
          <div className="perf-hero-meta-period">{heroDisplay.period}</div>
          <div className="perf-hero-meta-source">Official Source: Regnskapsregisteret ({currency})</div>
        </div>
      </div>

      {/* 4. Time-range selector */}
      <div className="perf-time-range-bar" role="toolbar" aria-label="Time range selector">
        {TIME_RANGES.map((r, idx, arr) => {
          const isActive = range === r;
          return (
            <React.Fragment key={r}>
              <button
                type="button"
                id={`perf-range-${r}-${orgNumber}`}
                className={`perf-range-pill-btn ${isActive ? "active" : ""}`}
                onClick={() => setRange(r)}
                title={`View ${r} historical performance`}
              >
                {r}
              </button>
              {idx < arr.length - 1 && <span className="perf-range-pipe" aria-hidden="true">|</span>}
            </React.Fragment>
          );
        })}
      </div>

      {/* 5. Chart Body or State */}
      {!hasChartData ? (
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
        /* Unified D3 Chart */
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
              <div className="tooltip-year font-mono">
                {tooltip.periodLabel ? `${tooltip.periodLabel} (FY ${tooltip.year})` : `FY ${tooltip.year}`}
              </div>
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
                  <span>Change:</span>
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
          <strong>Range:</strong> {range} {data?.time_range_note ? `· ${data.time_range_note}` : ""}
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
