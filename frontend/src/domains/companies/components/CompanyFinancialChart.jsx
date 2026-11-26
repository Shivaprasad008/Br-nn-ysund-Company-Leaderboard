/**
 * CompanyFinancialChart — Premium Trading-Style Financial Performance Chart.
 *
 * Visual design inspired by professional financial dashboards (wikifolio, TradingView style):
 * - Green performance line with gradient fill for revenue (positive default)
 * - Red/Green candlestick selector — disabled with clear explanation when no OHLC data
 * - Clean white background, minimal axes, smooth spline curve
 * - Interactive crosshair hover, floating tooltip, highlighted data points
 * - Chart type toggle: LINE | CANDLESTICK
 * - Metric selector: Revenue | Operating Profit | Employees | National Rank
 * - Time range: 1Y | 3Y | 5Y | MAX
 * - Responsive auto-resize, loading skeleton, error state, empty state
 *
 * DATA INTEGRITY:
 * - Only genuine annual statutory observations from Regnskapsregisteret are plotted.
 * - No fabricated points, no synthetic candlesticks from annual filings.
 * - Candlestick mode is disabled (explanatory state) unless genuine OHLC data is provided.
 */
import React, { useEffect, useRef, useState, useMemo, useCallback } from "react";
import * as d3 from "d3";
import { fetchFinancialHistory, formatCurrency } from "@/api";
import {
  BarChart2, ShieldCheck, Activity, AlertCircle, RefreshCw,
  Table, ChevronDown, ChevronUp, TrendingUp, CandlestickChart as CandlestickIcon,
  LineChart as LineChartIcon
} from "lucide-react";
import FinancialKpiSummary from "./FinancialKpiSummary";
import FinancialMetricSelector from "./FinancialMetricSelector";
import FinancialTimeRangeSelector from "./FinancialTimeRangeSelector";
import FinancialChartTooltip from "./FinancialChartTooltip";
import FinancialHistoryTable from "./FinancialHistoryTable";
import FinancialDataEmptyState from "./FinancialDataEmptyState";
import CandlestickChart from "./CandlestickChart";
import "./PerformanceGraph.css";

// ── Helpers ──────────────────────────────────────────────────────────────────
function fmtValue(v, currency = "NOK") {
  if (v == null) return "Not Available";
  const abs = Math.abs(v);
  const curr = currency ? ` ${currency}` : "";
  if (abs >= 1e9) return `${(v / 1e9).toFixed(2)}B${curr}`;
  if (abs >= 1e6) return `${(v / 1e6).toFixed(1)}M${curr}`;
  if (abs >= 1e3) return `${(v / 1e3).toFixed(0)}K${curr}`;
  return `${Number(v).toLocaleString("no-NO")}${curr}`;
}

/** Returns chart stroke color based on metric and trend. */
function chartColor(metric, isPositiveTrend = true) {
  if (metric === "rank") return "#7C3AED";
  if (metric === "profit") return isPositiveTrend ? "#16A34A" : "#DC2626";
  if (metric === "employees") return "#D97706";
  // Revenue: green for positive/neutral, red for decline
  return isPositiveTrend ? "#16A34A" : "#DC2626";
}

/** Returns gradient id for the metric / trend combo. */
function gradId(orgNumber, metric, isPositiveTrend) {
  if (metric === "rank") return `chart-grad-purple-${orgNumber}`;
  if (metric === "profit") return isPositiveTrend ? `chart-grad-green-${orgNumber}` : `chart-grad-red-${orgNumber}`;
  if (metric === "employees") return `chart-grad-amber-${orgNumber}`;
  return isPositiveTrend ? `chart-grad-green-${orgNumber}` : `chart-grad-red-${orgNumber}`;
}

// Chart type constants
const CHART_TYPE_LINE = "line";
const CHART_TYPE_CANDLESTICK = "candlestick";

// ── Main Component ────────────────────────────────────────────────────────────
export default function CompanyFinancialChart({
  orgNumber,
  companyName = null,
  compact = false,
  hideKpis = false,
  latestFinancial = null,
  company = null,
  // Optional: Pass genuine OHLC data to enable candlestick mode.
  // Shape: [{ date, open, high, low, close }]
  ohlcData = null,
}) {
  const svgRef = useRef(null);
  const wrapperRef = useRef(null);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeMetric, setActiveMetric] = useState("revenue");
  const [activeRange, setActiveRange] = useState("MAX");
  const [chartType, setChartType] = useState(CHART_TYPE_LINE);
  const [tooltip, setTooltip] = useState(null);
  const [showTable, setShowTable] = useState(false);
  const [dimensions, setDimensions] = useState({ width: 500, height: compact ? 80 : 260 });

  // In-memory cache to prevent duplicate fetches
  const cacheRef = useRef(new Map());

  const loadData = useCallback(() => {
    if (!orgNumber) return;
    const cacheKey = `${orgNumber}_${activeMetric}_${activeRange}`;
    if (cacheRef.current.has(cacheKey)) {
      setData(cacheRef.current.get(cacheKey));
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    fetchFinancialHistory(orgNumber, { metric: activeMetric, range: activeRange })
      .then((res) => {
        cacheRef.current.set(cacheKey, res);
        setData(res);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message || "Failed to load financial history");
        setLoading(false);
      });
  }, [orgNumber, activeMetric, activeRange]);

  useEffect(() => { loadData(); }, [loadData]);

  // Reset controls when company changes
  useEffect(() => {
    setData(null);
    setLoading(true);
    setError(null);
    setActiveMetric("revenue");
    setActiveRange("MAX");
    setChartType(CHART_TYPE_LINE);
    setTooltip(null);
    setShowTable(false);
    cacheRef.current.clear();
  }, [orgNumber]);

  // Responsive sizing
  useEffect(() => {
    if (!wrapperRef.current) return;
    const observer = new ResizeObserver(([entry]) => {
      const w = entry.contentRect.width;
      setDimensions({ width: w || 500, height: compact ? 80 : 260 });
    });
    observer.observe(wrapperRef.current);
    return () => observer.disconnect();
  }, [compact]);

  const series = data?.series || [];
  const displayName = companyName || data?.company_name || company?.name || `Org ${orgNumber}`;
  const currency = data?.currency || "NOK";
  const availableMetrics = data?.available_metrics || {};

  const getMetricVal = useCallback((d) => {
    if (!d) return null;
    if (d.value !== undefined && d.value !== null) return Number(d.value);
    if (activeMetric === "profit") return d.operating_profit != null ? Number(d.operating_profit) : null;
    if (activeMetric === "employees") return d.employee_count != null ? Number(d.employee_count) : null;
    if (activeMetric === "rank") return d.rank != null ? Number(d.rank) : null;
    return d.revenue != null ? Number(d.revenue) : null;
  }, [activeMetric]);

  // Deduplicated, chronologically sorted chart points
  const chartPoints = useMemo(() => {
    if (!series || series.length === 0) return [];
    const yearMap = new Map();
    for (const pt of series) {
      const yr = Number(pt.financial_year);
      if (!yr || isNaN(yr)) continue;
      const val = getMetricVal(pt);
      if (val === null || isNaN(val)) continue;
      if (!yearMap.has(yr)) {
        yearMap.set(yr, pt);
      } else {
        const existing = yearMap.get(yr);
        if (pt.verification_status === "verified" && existing.verification_status !== "verified") {
          yearMap.set(yr, pt);
        }
      }
    }
    return Array.from(yearMap.values()).sort((a, b) => Number(a.financial_year) - Number(b.financial_year));
  }, [series, getMetricVal]);

  const hasChartData = chartPoints.length > 0;
  const isSingle = chartPoints.length === 1;

  // Determine trend direction for color selection
  const isPositiveTrend = useMemo(() => {
    if (chartPoints.length < 2) return true;
    const first = getMetricVal(chartPoints[0]);
    const last = getMetricVal(chartPoints[chartPoints.length - 1]);
    if (first == null || last == null) return true;
    if (activeMetric === "rank") return last <= first; // lower rank number = better
    return last >= first;
  }, [chartPoints, getMetricVal, activeMetric]);

  // Comparison metrics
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
      if (Math.abs(prevVal) > 0) pctDiff = (absDiff / Math.abs(prevVal)) * 100;
    }
    return {
      latest: latestVal,
      prev: prevVal,
      latestYear: latestPt.financial_year,
      prevYear: prevPt ? prevPt.financial_year : null,
      absDiff,
      pctDiff,
      currency: latestPt.currency || currency,
    };
  }, [chartPoints, getMetricVal, data, currency]);

  // ── D3 Green Line Chart Drawing ────────────────────────────────────────────
  useEffect(() => {
    if (!hasChartData || !svgRef.current || !data || chartType !== CHART_TYPE_LINE) return;

    const { width, height } = dimensions;
    const margin = compact
      ? { top: 6, right: 6, bottom: 6, left: 6 }
      : { top: 20, right: 24, bottom: 36, left: 68 };

    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;
    if (innerW <= 0 || innerH <= 0) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();

    const defs = svg.append("defs");

    // Build gradient definitions (green, red, purple, amber)
    const gradients = [
      { id: `chart-grad-green-${orgNumber}`, color: "#16A34A" },
      { id: `chart-grad-red-${orgNumber}`, color: "#DC2626" },
      { id: `chart-grad-purple-${orgNumber}`, color: "#7C3AED" },
      { id: `chart-grad-amber-${orgNumber}`, color: "#D97706" },
    ];
    gradients.forEach(({ id, color }) => {
      const grad = defs.append("linearGradient")
        .attr("id", id)
        .attr("x1", "0%").attr("y1", "0%")
        .attr("x2", "0%").attr("y2", "100%");
      grad.append("stop").attr("offset", "0%").attr("stop-color", color).attr("stop-opacity", 0.18);
      grad.append("stop").attr("offset", "75%").attr("stop-color", color).attr("stop-opacity", 0.04);
      grad.append("stop").attr("offset", "100%").attr("stop-color", color).attr("stop-opacity", 0.0);
    });

    const isRank = activeMetric === "rank";
    const strokeColor = chartColor(activeMetric, isPositiveTrend);
    const fillGradId = gradId(orgNumber, activeMetric, isPositiveTrend);

    // X scale
    const numPoints = chartPoints.length;
    const xScale = d3.scaleLinear()
      .domain([0, Math.max(1, numPoints - 1)])
      .range(isSingle ? [innerW / 2, innerW / 2] : [0, innerW]);

    // Y scale — dynamic stock-style range
    const vals = chartPoints.map(getMetricVal).filter(v => v != null);
    let minVal = d3.min(vals) ?? 0;
    let maxVal = d3.max(vals) ?? 1;

    let yDomain;
    if (isRank) {
      yDomain = [maxVal + Math.max(2, (maxVal - minVal) * 0.15), Math.max(1, minVal - 1)];
    } else if (activeMetric === "profit") {
      const absMax = Math.max(Math.abs(minVal), Math.abs(maxVal));
      const pad = absMax * 0.2 || 10;
      yDomain = [Math.min(minVal - pad, 0), Math.max(maxVal + pad, 0)];
    } else {
      const diff = maxVal - minVal;
      if (diff > 0) {
        const pad = Math.max(diff * 0.22, maxVal * 0.04);
        yDomain = [Math.max(0, minVal - pad), maxVal + pad];
      } else {
        const pad = Math.max(maxVal * 0.15, 10);
        yDomain = [Math.max(0, minVal - pad), maxVal + pad];
      }
    }
    const yScale = d3.scaleLinear().domain(yDomain).range([innerH, 0]);

    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    // Subtle horizontal grid lines
    if (!compact) {
      const yTicks = yScale.ticks(4);
      yTicks.forEach((tick) => {
        g.append("line")
          .attr("x1", 0).attr("x2", innerW)
          .attr("y1", yScale(tick)).attr("y2", yScale(tick))
          .attr("stroke", "rgba(226,232,240,0.65)")
          .attr("stroke-dasharray", "3,4")
          .attr("stroke-width", 1);
      });
    }

    if (isSingle) {
      // ── Single verified data point ──
      const pt = chartPoints[0];
      const cx = innerW / 2;
      const val = getMetricVal(pt);
      const cy = yScale(val ?? 0);

      // Horizontal dashed baseline
      g.append("line")
        .attr("x1", 0).attr("x2", innerW)
        .attr("y1", cy).attr("y2", cy)
        .attr("stroke", strokeColor)
        .attr("stroke-dasharray", "4,4")
        .attr("stroke-width", 1.5)
        .attr("opacity", 0.5);

      // Gradient fill below baseline
      g.append("rect")
        .attr("x", 0).attr("y", cy)
        .attr("width", innerW).attr("height", Math.max(0, innerH - cy))
        .attr("fill", `url(#${fillGradId})`)
        .attr("opacity", 0.6);

      // Halo rings
      g.append("circle").attr("cx", cx).attr("cy", cy).attr("r", 20)
        .attr("fill", strokeColor).attr("opacity", 0.08);
      g.append("circle").attr("cx", cx).attr("cy", cy).attr("r", 10)
        .attr("fill", strokeColor).attr("opacity", 0.18);
      g.append("circle").attr("cx", cx).attr("cy", cy).attr("r", 5)
        .attr("fill", "#FFFFFF")
        .attr("stroke", strokeColor)
        .attr("stroke-width", 2.5);

      // Hit area
      g.append("circle").attr("cx", cx).attr("cy", cy).attr("r", 28)
        .attr("fill", "transparent")
        .style("cursor", "crosshair")
        .on("mouseenter", () => {
          setTooltip({
            x: cx + margin.left,
            y: cy + margin.top,
            year: pt.financial_year,
            periodLabel: pt.period_label,
            value: val,
            currency: pt.currency || currency,
            metric: activeMetric,
            diffPct: null,
          });
        })
        .on("mouseleave", () => setTooltip(null));

    } else {
      // ── Multi-point smooth spline ──

      // Area fill
      const areaGen = d3.area()
        .x((d, idx) => xScale(idx))
        .y0(innerH)
        .y1((d) => yScale(getMetricVal(d) ?? 0))
        .curve(d3.curveMonotoneX);

      g.append("path")
        .datum(chartPoints)
        .attr("fill", `url(#${fillGradId})`)
        .attr("d", areaGen);

      // Main performance line — the signature green line
      const lineGen = d3.line()
        .x((d, idx) => xScale(idx))
        .y((d) => yScale(getMetricVal(d) ?? 0))
        .curve(d3.curveMonotoneX);

      g.append("path")
        .datum(chartPoints)
        .attr("fill", "none")
        .attr("stroke", strokeColor)
        .attr("stroke-width", 2.5)
        .attr("stroke-linecap", "round")
        .attr("stroke-linejoin", "round")
        .attr("d", lineGen);

      // Vertical crosshair (shown on hover)
      const crosshair = g.append("line")
        .attr("y1", 0).attr("y2", innerH)
        .attr("stroke", strokeColor)
        .attr("stroke-width", 1)
        .attr("stroke-dasharray", "3,3")
        .attr("opacity", 0);

      // Data point dots
      chartPoints.forEach((pt, idx) => {
        const cx = xScale(idx);
        const val = getMetricVal(pt);
        const cy = yScale(val ?? 0);
        const isLatest = idx === chartPoints.length - 1;

        // Pulsing halo for latest point
        if (isLatest) {
          g.append("circle").attr("cx", cx).attr("cy", cy).attr("r", 10)
            .attr("fill", strokeColor).attr("opacity", 0.15)
            .attr("class", "pulse-ring");
        }

        const dot = g.append("circle")
          .attr("cx", cx).attr("cy", cy)
          .attr("r", isLatest ? 5 : 3.5)
          .attr("fill", "#FFFFFF")
          .attr("stroke", strokeColor)
          .attr("stroke-width", isLatest ? 2.5 : 2)
          .attr("class", "chart-data-dot");

        // Wide transparent hit area
        g.append("circle")
          .attr("cx", cx).attr("cy", cy).attr("r", 20)
          .attr("fill", "transparent")
          .style("cursor", "crosshair")
          .on("mouseenter", () => {
            dot.attr("r", 6).attr("fill", strokeColor);
            crosshair.attr("x1", cx).attr("x2", cx).attr("opacity", 0.5);

            let diffPct = null;
            if (idx > 0) {
              const pVal = getMetricVal(chartPoints[idx - 1]);
              if (pVal && pVal !== 0 && val != null) {
                diffPct = (((val - pVal) / Math.abs(pVal)) * 100).toFixed(1);
              }
            }
            setTooltip({
              x: cx + margin.left,
              y: cy + margin.top,
              year: pt.financial_year,
              periodLabel: pt.period_label,
              value: val,
              currency: pt.currency || currency,
              metric: activeMetric,
              diffPct,
            });
          })
          .on("mouseleave", () => {
            dot.attr("r", isLatest ? 5 : 3.5).attr("fill", "#FFFFFF");
            crosshair.attr("opacity", 0);
            setTooltip(null);
          });
      });
    }

    // ── Axes ──
    if (!compact) {
      // Y-axis (left)
      const yAxis = d3.axisLeft(yScale)
        .ticks(4)
        .tickFormat((v) => {
          if (isRank) return `#${Math.round(v)}`;
          if (activeMetric === "employees") return v >= 1000 ? `${(v / 1000).toFixed(0)}k` : `${v}`;
          const abs = Math.abs(v);
          if (abs >= 1e9) return `${(v / 1e9).toFixed(1)}B`;
          if (abs >= 1e6) return `${(v / 1e6).toFixed(0)}M`;
          if (abs >= 1e3) return `${(v / 1e3).toFixed(0)}K`;
          return `${v}`;
        });

      const yAxisG = g.append("g").call(yAxis);
      yAxisG.select(".domain").remove();
      yAxisG.selectAll(".tick line").remove();
      yAxisG.selectAll(".tick text")
        .attr("fill", "#8F9CAE")
        .attr("font-size", "11px")
        .attr("font-family", "var(--font-mono, monospace)");

      // X-axis labels
      const xAxisG = g.append("g").attr("transform", `translate(0,${innerH})`);
      chartPoints.forEach((pt, idx) => {
        const cx = xScale(idx);
        xAxisG.append("text")
          .attr("x", cx)
          .attr("y", 22)
          .attr("text-anchor", "middle")
          .attr("fill", "#8F9CAE")
          .attr("font-size", "11px")
          .attr("font-family", "var(--font-mono, monospace)")
          .text(pt.period_label ? pt.period_label : `FY ${pt.financial_year}`);
      });
    }

  }, [chartPoints, activeMetric, dimensions, compact, data, currency, hasChartData, isSingle, orgNumber, getMetricVal, isPositiveTrend, chartType]);

  // ── Render ──────────────────────────────────────────────────────────────────

  // Loading skeleton
  if (loading && !data) {
    return (
      <div className="datafast-dashboard-card" ref={wrapperRef}>
        <div className="datafast-skeleton-wrap">
          <div className="datafast-skeleton-header" />
          <div className="datafast-skeleton-kpis">
            {[1, 2, 3, 4, 5, 6].map(i => <div key={i} className="datafast-skeleton-pill" />)}
          </div>
          <div className="datafast-skeleton-chart" />
        </div>
      </div>
    );
  }

  // Error state
  if (error && !data) {
    return (
      <div className="datafast-dashboard-card" ref={wrapperRef}>
        <FinancialDataEmptyState type="error" onResetRange={loadData} />
      </div>
    );
  }

  const hasGenuineOhlc = Array.isArray(ohlcData) && ohlcData.length > 0;

  return (
    <div className="datafast-dashboard-card" ref={wrapperRef}>

      {/* ── 1. Header Row: Identity + Chart-Type Toggle + Time Range ── */}
      <div className="datafast-header-row">
        <div className="datafast-identity-block">
          <div className="datafast-logo-icon">
            <BarChart2 size={15} className="text-accent-green" aria-hidden="true" />
          </div>
          <div className="datafast-identity-text">
            <div className="datafast-company-title" title={displayName}>
              {displayName}
            </div>
            <div className="datafast-company-sub font-mono">
              Org. {orgNumber} · Regnskapsregisteret
            </div>
          </div>
        </div>

        <div className="datafast-header-controls">
          {/* Chart type selector: LINE | CANDLESTICK */}
          <div className="chart-type-selector" role="group" aria-label="Chart type">
            <button
              type="button"
              className={`chart-type-btn ${chartType === CHART_TYPE_LINE ? "active" : ""}`}
              onClick={() => setChartType(CHART_TYPE_LINE)}
              title="Line chart — verified annual financial history"
            >
              <LineChartIcon size={12} aria-hidden="true" />
              <span>Line</span>
            </button>
            <button
              type="button"
              className={`chart-type-btn ${chartType === CHART_TYPE_CANDLESTICK ? "active" : ""} ${!hasGenuineOhlc ? "ohlc-disabled" : ""}`}
              onClick={() => setChartType(CHART_TYPE_CANDLESTICK)}
              title={
                hasGenuineOhlc
                  ? "Candlestick chart — genuine OHLC trading data"
                  : "Candlestick requires genuine OHLC market data (unavailable for annual accounts)"
              }
            >
              <CandlestickIcon size={12} aria-hidden="true" />
              <span>Candlestick</span>
              {!hasGenuineOhlc && <span className="ohlc-na-badge">N/A</span>}
            </button>
          </div>

          {/* Time-Range Selector */}
          <FinancialTimeRangeSelector
            activeRange={activeRange}
            onSelectRange={(r) => setActiveRange(r)}
            onReset={() => setActiveRange("MAX")}
          />
        </div>
      </div>

      {/* ── 2. KPI Summary Row ── */}
      {!hideKpis && (
        <FinancialKpiSummary
          latestRevenue={latestFinancial?.revenue || data?.latest_value}
          latestProfit={latestFinancial?.operating_profit || data?.operating_profit}
          employeeCount={company?.employee_count || data?.employee_count}
          nationalRank={company?.rank || data?.rank}
          rankMovement={data?.rank_movement}
          yoyGrowth={data?.yoy_revenue_growth}
          latestYear={latestFinancial?.financial_year || data?.series?.[data.series.length - 1]?.financial_year}
          currency={currency}
          dataPoints={data?.data_points || series.length}
          verifiedDate={data?.retrieved_at}
        />
      )}

      {/* ── 3. Metric Selector + Table Toggle ── */}
      <div className="datafast-controls-strip">
        <FinancialMetricSelector
          activeMetric={activeMetric}
          onSelectMetric={(m) => setActiveMetric(m)}
          availableMetrics={availableMetrics}
        />
        <button
          type="button"
          className="datafast-toggle-table-btn"
          onClick={() => setShowTable(t => !t)}
          title="Toggle verified annual accounts table"
        >
          <Table size={12} />
          <span>{showTable ? "Hide Accounts" : "View Accounts"}</span>
          {showTable ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
        </button>
      </div>

      {/* ── 4. Chart Canvas ── */}
      {chartType === CHART_TYPE_CANDLESTICK ? (
        // Candlestick panel — shows genuine OHLC or explanatory state
        <CandlestickChart
          ohlcData={ohlcData}
          orgNumber={orgNumber}
          companyName={displayName}
          currency={currency}
        />
      ) : !hasChartData ? (
        // Empty / no data for metric
        <FinancialDataEmptyState
          type="no-metric"
          metric={activeMetric}
          onResetRange={() => setActiveMetric("revenue")}
        />
      ) : (
        // Green line chart
        <div className="datafast-chart-stage" style={{ position: "relative" }}>
          <svg
            ref={svgRef}
            width="100%"
            height={dimensions.height}
            className="datafast-svg-chart"
          />

          {/* Interactive Tooltip */}
          {tooltip && (
            <FinancialChartTooltip
              x={tooltip.x}
              y={tooltip.y}
              maxWidth={dimensions.width}
              year={tooltip.year}
              periodLabel={tooltip.periodLabel}
              value={tooltip.value}
              metric={tooltip.metric}
              currency={tooltip.currency}
              diffPct={tooltip.diffPct}
            />
          )}

          {isSingle && (
            <div className="datafast-single-note">
              <span>
                ● Certified annual accounts on file for{" "}
                <strong>FY {chartPoints[0].financial_year}</strong>. Subsequent statutory filings
                will form a continuous trajectory.
              </span>
            </div>
          )}
        </div>
      )}

      {/* ── 5. Expandable Annual Accounts Table ── */}
      {showTable && series.length > 0 && (
        <FinancialHistoryTable series={series} currency={currency} />
      )}

      {/* ── 6. Statutory Audit Footnote ── */}
      <div className="datafast-audit-footnote">
        <div className="datafast-footnote-left">
          <ShieldCheck size={11} className="text-accent-emerald" />
          <span>
            Verified statutory data from{" "}
            <strong>Brønnøysundregistrene</strong> (NGAAP) · Currency:{" "}
            <strong>{currency}</strong>
          </span>
        </div>
        <div className="datafast-footnote-right">
          <span>
            {activeRange}{" "}
            {data?.time_range_note ? `· ${data.time_range_note}` : ""}
          </span>
        </div>
      </div>
    </div>
  );
}
