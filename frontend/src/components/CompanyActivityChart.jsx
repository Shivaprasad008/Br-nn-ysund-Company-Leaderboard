/**
 * CompanyActivityChart — TrustMRR-inspired event timeline chart.
 *
 * Shows a company's OWN real logged events: rank changes, financial record updates.
 * - X-axis: date/time of each real logged event
 * - Y-axis: revenue value OR rank at that point in time
 * - Small circular markers at each real data point with event-type icon
 * - Hover tooltip: event type, date, before/after value
 * - Empty state when < 2 data points: "Not enough history yet..."
 *
 * NEVER shows visitors, traffic, or any metric this system doesn't track.
 */
import React, { useEffect, useRef, useState } from "react";
import * as d3 from "d3";
import { Activity, Clock, Info, TrendingUp, FileText } from "lucide-react";
import { fetchRankingHistory, fetchPerformanceSeries, formatCurrency } from "../api";

function parseDate(s) {
  if (!s) return null;
  if (typeof s === "number") return new Date(String(s).length === 4 ? `${s}-01-01` : s);
  return new Date(s);
}

export default function CompanyActivityChart({ orgNumber }) {
  const svgRef = useRef(null);
  const wrapperRef = useRef(null);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tooltip, setTooltip] = useState(null);
  const [chartWidth, setChartWidth] = useState(500);

  // Fetch ranking history + performance series and merge into event list
  useEffect(() => {
    if (!orgNumber) return;
    setLoading(true);

    Promise.allSettled([
      fetchRankingHistory(orgNumber),
      fetchPerformanceSeries(orgNumber),
    ]).then(([rankRes, perfRes]) => {
      const built = [];

      // Ranking history events
      const rankHistory = rankRes.status === "fulfilled" ? rankRes.value : null;
      if (rankHistory?.history && Array.isArray(rankHistory.history)) {
        rankHistory.history.forEach((h, i, arr) => {
          const d = parseDate(h.snapshot_date || h.financial_year);
          if (!d) return;
          built.push({
            date: d,
            type: "rank",
            label: "Rank",
            value: h.rank,
            valueBefore: i > 0 ? arr[i - 1].rank : null,
            display: `#${h.rank}`,
            displayBefore: i > 0 ? `#${arr[i - 1].rank}` : null,
            revenue: h.revenue,
            currency: h.currency || "NOK",
            year: h.financial_year,
          });
        });
      }

      // Performance series events (financial record updates)
      const perf = perfRes.status === "fulfilled" ? perfRes.value : null;
      if (perf?.series && Array.isArray(perf.series) && perf.series.length > 0) {
        perf.series.forEach((p, i, arr) => {
          const d = parseDate(p.financial_year);
          if (!d) return;
          // Only add if not already represented by a rank-history entry for same year
          const alreadyHas = built.some((e) => e.type === "rank" && e.year === p.financial_year);
          if (!alreadyHas) {
            built.push({
              date: d,
              type: "financial",
              label: "Financial Record",
              value: p.revenue,
              valueBefore: i > 0 ? arr[i - 1].revenue : null,
              display: formatCurrency(p.revenue, p.currency || "NOK"),
              displayBefore: i > 0 ? formatCurrency(arr[i - 1].revenue, p.currency || "NOK") : null,
              revenue: p.revenue,
              currency: p.currency || "NOK",
              year: p.financial_year,
            });
          }
        });
      }

      built.sort((a, b) => a.date - b.date);
      setEvents(built);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [orgNumber]);

  // Track width
  useEffect(() => {
    if (!wrapperRef.current) return;
    const obs = new ResizeObserver(([entry]) => setChartWidth(entry.contentRect.width || 500));
    obs.observe(wrapperRef.current);
    return () => obs.disconnect();
  }, []);

  // Draw chart
  useEffect(() => {
    if (!svgRef.current || events.length < 2) return;

    const h = 190;
    const margin = { top: 24, right: 24, bottom: 36, left: 80 };
    const innerW = chartWidth - margin.left - margin.right;
    const innerH = h - margin.top - margin.bottom;
    if (innerW <= 0 || innerH <= 0) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();

    const defs = svg.append("defs");
    const grad = defs.append("linearGradient").attr("id", "ca-grad")
      .attr("x1", "0%").attr("y1", "0%").attr("x2", "0%").attr("y2", "100%");
    grad.append("stop").attr("offset", "0%").attr("stop-color", "#2563EB").attr("stop-opacity", 0.18);
    grad.append("stop").attr("offset", "100%").attr("stop-color", "#2563EB").attr("stop-opacity", 0.02);

    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    const xScale = d3.scaleTime()
      .domain(d3.extent(events, (d) => d.date))
      .range([0, innerW]);

    const revenues = events.filter((e) => e.revenue != null).map((e) => e.revenue);
    const yScale = d3.scaleLinear()
      .domain([Math.min(0, d3.min(revenues) ?? 0), Math.max(d3.max(revenues) ?? 1, 1)])
      .nice(4)
      .range([innerH, 0]);

    // Grid
    g.append("g")
      .call(d3.axisLeft(yScale).ticks(4).tickSize(-innerW).tickFormat(""))
      .selectAll(".tick line").attr("stroke", "rgba(100,116,139,0.12)").attr("stroke-dasharray", "3 3");
    g.select(".domain").remove();

    // Area
    const eventsWithRevenue = events.filter((e) => e.revenue != null);
    if (eventsWithRevenue.length >= 2) {
      const areaGen = d3.area()
        .x((d) => xScale(d.date))
        .y0(innerH).y1((d) => yScale(d.revenue))
        .curve(d3.curveMonotoneX);
      g.append("path").datum(eventsWithRevenue).attr("fill", "url(#ca-grad)").attr("d", areaGen);

      const lineGen = d3.line()
        .x((d) => xScale(d.date)).y((d) => yScale(d.revenue))
        .curve(d3.curveMonotoneX);
      g.append("path").datum(eventsWithRevenue)
        .attr("fill", "none").attr("stroke", "#2563EB").attr("stroke-width", 2.25)
        .attr("stroke-linecap", "round").attr("d", lineGen);
    }

    // X axis
    g.append("g").attr("transform", `translate(0,${innerH})`)
      .call(d3.axisBottom(xScale).ticks(Math.min(events.length, 6)).tickFormat(d3.timeFormat("%Y")))
      .selectAll("text").attr("fill", "var(--text-muted)").attr("font-size", "10px").attr("font-family", "Arial, Helvetica, sans-serif");

    // Y axis
    g.append("g").call(d3.axisLeft(yScale).ticks(4).tickFormat((v) => {
      const abs = Math.abs(v);
      if (abs >= 1e9) return `${(v / 1e9).toFixed(1)}B`;
      if (abs >= 1e6) return `${(v / 1e6).toFixed(0)}M`;
      if (abs >= 1e3) return `${(v / 1e3).toFixed(0)}K`;
      return v;
    })).selectAll("text").attr("fill", "var(--text-muted)").attr("font-size", "10px").attr("font-family", "Arial, Helvetica, sans-serif");

    // Event markers
    events.forEach((ev, i) => {
      const cx = xScale(ev.date);
      const cy = ev.revenue != null ? yScale(ev.revenue) : innerH / 2;
      const isRank = ev.type === "rank";

      // Outer ring
      g.append("circle").attr("cx", cx).attr("cy", cy).attr("r", 8)
        .attr("fill", "var(--bg-card)").attr("stroke", isRank ? "#7C3AED" : "#16A34A").attr("stroke-width", 2);

      // Inner dot
      g.append("circle").attr("cx", cx).attr("cy", cy).attr("r", 3.5)
        .attr("fill", isRank ? "#7C3AED" : "#16A34A");

      // Hover hitbox
      g.append("circle").attr("cx", cx).attr("cy", cy).attr("r", 18)
        .attr("fill", "transparent").style("cursor", "pointer")
        .on("mouseenter", (event) => {
          const rect = wrapperRef.current?.getBoundingClientRect();
          setTooltip({
            x: event.clientX - (rect?.left || 0),
            y: event.clientY - (rect?.top || 0),
            event: ev,
          });
        })
        .on("mouseleave", () => setTooltip(null));
    });

  }, [events, chartWidth]);

  if (loading) {
    return (
      <div className="company-activity-panel">
        <div className="activity-panel-header">
          <div className="activity-panel-title"><Activity size={13} /><span>Company Update Activity</span></div>
        </div>
        <div className="activity-empty-state">
          <Activity size={16} /><p>Loading activity timeline…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="company-activity-panel">
      <div className="activity-panel-header">
        <div className="activity-panel-title">
          <Clock size={13} />
          <span>Company Update Activity</span>
        </div>
        <div style={{ display: "flex", gap: "0.75rem", fontSize: "0.7rem", color: "var(--text-muted)" }}>
          <span style={{ display: "flex", alignItems: "center", gap: "0.25rem" }}>
            <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#7C3AED", display: "inline-block" }} /> Rank change
          </span>
          <span style={{ display: "flex", alignItems: "center", gap: "0.25rem" }}>
            <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#16A34A", display: "inline-block" }} /> Financial record
          </span>
        </div>
      </div>

      {events.length < 2 ? (
        <div className="activity-empty-state">
          <Info size={16} />
          <p>Not enough history yet to show an activity timeline.</p>
        </div>
      ) : (
        <div className="activity-chart-wrapper" ref={wrapperRef} style={{ position: "relative" }}>
          <svg ref={svgRef} width="100%" height={190} style={{ overflow: "visible" }} />

          {tooltip && (
            <div
              className="activity-tooltip"
              style={{
                left: Math.min(tooltip.x + 14, chartWidth - 220),
                top: Math.max(tooltip.y - 80, 4),
              }}
            >
              <div className="activity-tooltip-event">
                {tooltip.event.type === "rank" ? "↕ Rank Change" : "📄 Financial Record"}
              </div>
              <div className="activity-tooltip-row">
                <span>Year:</span>
                <span className="activity-tooltip-val">{tooltip.event.year}</span>
              </div>
              {tooltip.event.display && (
                <div className="activity-tooltip-row">
                  <span>{tooltip.event.type === "rank" ? "Rank:" : "Revenue:"}</span>
                  <span className="activity-tooltip-val">{tooltip.event.display}</span>
                </div>
              )}
              {tooltip.event.displayBefore && (
                <div className="activity-tooltip-row">
                  <span>Previous:</span>
                  <span className="activity-tooltip-val" style={{ color: "var(--text-muted)" }}>{tooltip.event.displayBefore}</span>
                </div>
              )}
              {tooltip.event.revenue != null && tooltip.event.type === "rank" && (
                <div className="activity-tooltip-row">
                  <span>Revenue:</span>
                  <span className="activity-tooltip-val">{formatCurrency(tooltip.event.revenue, tooltip.event.currency)}</span>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
