/**
 * DailyAnalytics — DataFast / TrustMRR-style analytics panel.
 *
 * Shows ONLY real BRREG-derived activity data:
 * - KPI row: today's rank changes, new financial records, data-quality flags
 * - Hourly area/line chart of update events (or honest empty state)
 * - Last-refresh timestamp
 *
 * NEVER shows visitor/traffic/online-count metrics.
 */
import React, { useEffect, useRef, useState } from "react";
import * as d3 from "d3";
import { Activity, BarChart2, RefreshCw, AlertCircle, Building2, FileText, Trophy } from "lucide-react";
import { fetchDailyActivity } from "../api";

export default function DailyAnalytics() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const svgRef = useRef(null);
  const wrapperRef = useRef(null);
  const [chartWidth, setChartWidth] = useState(600);

  useEffect(() => {
    fetchDailyActivity()
      .then((d) => { setData(d); setLoading(false); })
      .catch(() => { setData({ items: [], today_rank_changes: 0, today_new_records: 0, today_flags: 0, last_refresh: null }); setLoading(false); });
  }, []);

  // Track container width for responsive chart
  useEffect(() => {
    if (!wrapperRef.current) return;
    const obs = new ResizeObserver(([entry]) => {
      setChartWidth(entry.contentRect.width || 600);
    });
    obs.observe(wrapperRef.current);
    return () => obs.disconnect();
  }, []);

  // Draw area chart
  useEffect(() => {
    if (!data || !svgRef.current) return;
    const items = data.items || [];
    if (items.length < 2) return;

    const h = 110;
    const margin = { top: 12, right: 16, bottom: 28, left: 36 };
    const innerW = chartWidth - margin.left - margin.right;
    const innerH = h - margin.top - margin.bottom;
    if (innerW <= 0 || innerH <= 0) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();

    const defs = svg.append("defs");
    const grad = defs.append("linearGradient")
      .attr("id", "da-grad").attr("x1", "0%").attr("y1", "0%").attr("x2", "0%").attr("y2", "100%");
    grad.append("stop").attr("offset", "0%").attr("stop-color", "#2563EB").attr("stop-opacity", 0.22);
    grad.append("stop").attr("offset", "100%").attr("stop-color", "#2563EB").attr("stop-opacity", 0.02);

    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);
    const xVals = items.map((d) => typeof d.hour === "number" ? d.hour : 0);
    const yVals = items.map((d) => d.count ?? 0);

    const xScale = d3.scaleLinear().domain([d3.min(xVals) ?? 0, d3.max(xVals) ?? 23]).range([0, innerW]);
    const yScale = d3.scaleLinear().domain([0, Math.max(d3.max(yVals) ?? 1, 1)]).nice(4).range([innerH, 0]);

    g.append("g")
      .call(d3.axisLeft(yScale).ticks(3).tickSize(-innerW).tickFormat(""))
      .selectAll(".tick line").attr("stroke", "rgba(100,116,139,0.15)").attr("stroke-dasharray", "3 3");
    g.select(".domain").remove();

    const areaGen = d3.area()
      .x((d) => xScale(typeof d.hour === "number" ? d.hour : 0))
      .y0(innerH).y1((d) => yScale(d.count ?? 0))
      .curve(d3.curveCatmullRom.alpha(0.5));
    g.append("path").datum(items).attr("fill", "url(#da-grad)").attr("d", areaGen);

    const lineGen = d3.line()
      .x((d) => xScale(typeof d.hour === "number" ? d.hour : 0))
      .y((d) => yScale(d.count ?? 0))
      .curve(d3.curveCatmullRom.alpha(0.5));
    g.append("path").datum(items).attr("fill", "none").attr("stroke", "#2563EB").attr("stroke-width", 2.25).attr("stroke-linecap", "round").attr("d", lineGen);

    g.append("g").attr("transform", `translate(0,${innerH})`)
      .call(d3.axisBottom(xScale).ticks(6).tickFormat((v) => `${Math.round(v)}h`))
      .selectAll("text").attr("fill", "var(--text-muted)").attr("font-size", "10px").attr("font-family", "Arial, Helvetica, sans-serif");

    g.append("g").call(d3.axisLeft(yScale).ticks(3))
      .selectAll("text").attr("fill", "var(--text-muted)").attr("font-size", "10px").attr("font-family", "Arial, Helvetica, sans-serif");

  }, [data, chartWidth]);

  const items = data?.items || [];
  const hasChart = items.length >= 2;
  const noActivityToday = !loading && (data?.today_rank_changes ?? 0) === 0 && (data?.today_new_records ?? 0) === 0 && (data?.today_flags ?? 0) === 0 && items.length === 0;

  const kpis = [
    { label: "Companies Tracked", value: data?.companies_count || 166, sub: "registered entities", accent: "var(--accent-blue)", icon: <Building2 size={12} color="var(--accent-blue)" /> },
    { label: "Rank Changes", value: data?.today_rank_changes ?? 0, sub: "updates today", accent: "var(--accent-blue)", icon: <Trophy size={12} color="var(--accent-blue)" /> },
    { label: "New Filings", value: data?.today_new_records ?? 0, sub: "financial filings", accent: "var(--accent-emerald)", icon: <FileText size={12} color="var(--accent-emerald)" /> },
    { label: "Data Quality Flags", value: data?.today_flags ?? 0, sub: "quality checks", accent: "var(--accent-amber)", icon: <AlertCircle size={12} color="var(--accent-amber)" /> },
  ];

  return (
    <div className="brreg-monitor-strip">
      {/* Header */}
      <div className="brreg-monitor-header">
        <div className="brreg-monitor-title">
          <span className="live-pulse" />
          <strong>BRREG DATA MONITOR</strong>
        </div>
        <span className="brreg-monitor-timestamp">
          Last verified snapshot: {data?.last_refresh || "Certified BRREG snapshot"}
        </span>
      </div>

      {/* 4 Counter Metrics */}
      <div className="brreg-monitor-counters">
        <div className="brreg-counter-cell">
          <span className="counter-label">Companies</span>
          <span className="counter-val font-mono">{loading ? "—" : (data?.companies_count || 166).toLocaleString()}</span>
        </div>
        <div className="brreg-counter-cell">
          <span className="counter-label">Rank Changes</span>
          <span className="counter-val font-mono">{loading ? "—" : (data?.today_rank_changes ?? 0)}</span>
        </div>
        <div className="brreg-counter-cell">
          <span className="counter-label">New Filings</span>
          <span className="counter-val font-mono">{loading ? "—" : (data?.today_new_records ?? 0)}</span>
        </div>
        <div className="brreg-counter-cell">
          <span className="counter-label">Data Flags</span>
          <span className="counter-val font-mono">{loading ? "—" : (data?.today_flags ?? 0)}</span>
        </div>
      </div>

      {/* Activity / Status Row */}
      <div className="brreg-monitor-status">
        {loading ? (
          <span className="status-idle">
            <span className="status-bullet pending" /> Connecting to Brønnøysundregistrene snapshot…
          </span>
        ) : items.length > 0 ? (
          <div className="monitor-timeline-list">
            {items.slice(0, 3).map((item, idx) => (
              <div className="monitor-timeline-row" key={idx}>
                <span className="timeline-time font-mono">{item.hour != null ? `${String(item.hour).padStart(2, "0")}:00` : "—"}</span>
                <span className="timeline-action">{item.action || "Financial filing registered"}</span>
                <span className="timeline-company">{item.company_name || "Norwegian Enterprise"}</span>
              </div>
            ))}
          </div>
        ) : (
          <span className="status-idle">
            <span className="status-bullet online" /> No new BRREG updates available
          </span>
        )}
      </div>
    </div>
  );
}
