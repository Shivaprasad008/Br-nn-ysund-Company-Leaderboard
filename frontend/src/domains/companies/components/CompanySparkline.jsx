import React, { useEffect, useState } from "react";
import { fetchPerformanceSeries } from "@/api";

// In-memory module cache to eliminate refetches and layout flicker
const seriesCache = new Map();

/**
 * MicroSvgSparkline — renders a subtle, clean 30x12 SVG polyline from real filing points.
 */
function MicroSvgSparkline({ points, isUp }) {
  if (!points || points.length === 0) return null;
  const width = 30;
  const height = 12;
  const padding = 1.5;
  const strokeColor = isUp ? "#16A34A" : "#DC2626";

  if (points.length === 1) {
    const cy = height / 2;
    return (
      <svg
        className="micro-sparkline-svg"
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        aria-hidden="true"
      >
        <line
          x1={padding}
          y1={cy}
          x2={width - padding}
          y2={cy}
          stroke={strokeColor}
          strokeWidth="1.2"
          strokeDasharray="2,2"
          opacity="0.6"
        />
        <circle cx={width / 2} cy={cy} r="2.2" fill={strokeColor} />
      </svg>
    );
  }

  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = max - min || 1;

  const coords = points.map((val, idx) => {
    const x = padding + (idx / (points.length - 1)) * (width - 2 * padding);
    const y = height - padding - ((val - min) / range) * (height - 2 * padding);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  return (
    <svg
      className="micro-sparkline-svg"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
    >
      <polyline
        fill="none"
        stroke={strokeColor}
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={coords.join(" ")}
      />
    </svg>
  );
}

/**
 * CompanySparkline — Market-inspired trend indicator with optional real micro sparkline
 */
export default function CompanySparkline({
  orgNumber,
  operatingProfit,
  marginPct,
}) {
  const [points, setPoints] = useState(() => seriesCache.get(orgNumber) || null);

  useEffect(() => {
    if (!orgNumber) return;
    if (seriesCache.has(orgNumber)) {
      setPoints(seriesCache.get(orgNumber));
      return;
    }

    let cancelled = false;
    fetchPerformanceSeries(orgNumber)
      .then((data) => {
        if (cancelled) return;
        const series = Array.isArray(data) ? data : data?.series || data?.data || [];
        const revenues = series
          .filter((d) => d.revenue !== null && d.revenue !== undefined)
          .map((d) => d.revenue);
        seriesCache.set(orgNumber, revenues);
        setPoints(revenues);
      })
      .catch(() => {
        if (cancelled) return;
        seriesCache.set(orgNumber, []);
        setPoints([]);
      });

    return () => {
      cancelled = true;
    };
  }, [orgNumber]);

  // 1. If 2+ verified revenue filings exist, compute real YoY revenue growth & SVG sparkline
  if (points && points.length >= 2) {
    const latest = points[points.length - 1];
    const prev = points[points.length - 2];
    const diffPct = prev > 0 ? ((latest - prev) / prev) * 100 : 0;
    const isUp = diffPct > 0;
    const isZero = Math.abs(diffPct) < 0.01;
    const formatted = `${diffPct > 0 ? "+" : ""}${diffPct.toFixed(1)}%`;

    if (isZero) {
      return (
        <span className="trend-wrap" title="Revenue unchanged between filings">
          <MicroSvgSparkline points={points} isUp={true} />
          <span className="trend-tag neutral">→ 0.0%</span>
        </span>
      );
    }

    return (
      <span
        className="trend-wrap"
        title={`Verified annual revenue change: ${formatted}`}
      >
        <MicroSvgSparkline points={points} isUp={isUp} />
        <span className={`trend-tag ${isUp ? "up" : "down"}`}>
          <span className="trend-arrow">{isUp ? "↗" : "↘"}</span>
          <span>{formatted}</span>
        </span>
      </span>
    );
  }

  // 2. Fallback: single-year filing trend based on operating margin (no fake sparkline)
  if (operatingProfit !== null && operatingProfit !== undefined) {
    const isProfitable = operatingProfit >= 0;
    const margin = marginPct !== null && marginPct !== undefined ? marginPct : 0;
    const formatted = `${isProfitable ? "+" : ""}${Number(margin).toFixed(1)}%`;

    return (
      <span className="trend-wrap" title={`Operating margin: ${formatted}`}>
        <MicroSvgSparkline points={points && points.length ? points : [1]} isUp={isProfitable} />
        <span className={`trend-tag ${isProfitable ? "up" : "down"}`}>
          <span className="trend-arrow">{isProfitable ? "↗" : "↘"}</span>
          <span>{formatted}</span>
        </span>
      </span>
    );
  }

  // 3. Fallback: plain '—' (no filing change data available)
  return (
    <span className="trend-tag na" title="No comparative trend on file">
      —
    </span>
  );
}
