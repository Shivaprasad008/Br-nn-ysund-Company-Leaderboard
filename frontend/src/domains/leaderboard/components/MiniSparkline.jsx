/**
 * MiniSparkline — Compact financial sparkline for leaderboard rows.
 *
 * Renders a small SVG line chart with:
 * - Green fill for uptrend, red for downtrend
 * - Subtle gradient area fill
 * - Hover tooltip showing year and value
 * - Only renders when >= 2 genuine data points exist
 */
import React, { useRef, useState } from "react";

function fmtShort(v) {
  if (v == null) return "N/A";
  const abs = Math.abs(v);
  if (abs >= 1e9) return `${(v / 1e9).toFixed(1)}B`;
  if (abs >= 1e6) return `${(v / 1e6).toFixed(1)}M`;
  if (abs >= 1e3) return `${(v / 1e3).toFixed(0)}K`;
  return `${Number(v).toFixed(0)}`;
}

export default function MiniSparkline({ points, years, currency = "NOK", isUp }) {
  const svgRef = useRef(null);
  const [tooltip, setTooltip] = useState(null);

  if (!points || points.length < 2) return null;

  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = max - min || 1;

  const width = 56;
  const height = 20;
  const padding = { x: 2, y: 2.5 };

  const coords = points.map((val, idx) => {
    const x = padding.x + (idx / (points.length - 1)) * (width - 2 * padding.x);
    const y = height - padding.y - ((val - min) / range) * (height - 2 * padding.y);
    return { x, y, val, year: years ? years[idx] : null };
  });

  const polylinePoints = coords.map(c => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");

  // Area path (closed polygon for gradient fill)
  const areaPath = [
    `M ${coords[0].x.toFixed(1)},${(height - padding.y).toFixed(1)}`,
    ...coords.map(c => `L ${c.x.toFixed(1)},${c.y.toFixed(1)}`),
    `L ${coords[coords.length - 1].x.toFixed(1)},${(height - padding.y).toFixed(1)}`,
    "Z",
  ].join(" ");

  const strokeColor = isUp ? "#16A34A" : "#DC2626";
  const gradStartColor = isUp ? "#16A34A" : "#DC2626";
  const gradId = `spark-grad-${isUp ? "g" : "r"}-${Math.round(points[0])}`;

  const handleMouseMove = (e) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const svgX = e.clientX - rect.left;
    // Find nearest point
    const nearest = coords.reduce((best, c) => {
      return Math.abs(c.x - svgX) < Math.abs(best.x - svgX) ? c : best;
    }, coords[0]);
    setTooltip({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      val: nearest.val,
      year: nearest.year,
    });
  };

  return (
    <div
      style={{ position: "relative", display: "inline-flex", alignItems: "center" }}
      onMouseLeave={() => setTooltip(null)}
    >
      <svg
        ref={svgRef}
        className="intel-mini-sparkline"
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        aria-hidden="true"
        onMouseMove={handleMouseMove}
        style={{ cursor: "crosshair", display: "block" }}
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={gradStartColor} stopOpacity="0.22" />
            <stop offset="100%" stopColor={gradStartColor} stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Gradient area fill */}
        <path d={areaPath} fill={`url(#${gradId})`} />

        {/* Performance line */}
        <polyline
          fill="none"
          stroke={strokeColor}
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={polylinePoints}
        />

        {/* Latest point dot */}
        <circle
          cx={coords[coords.length - 1].x}
          cy={coords[coords.length - 1].y}
          r={2}
          fill="#FFFFFF"
          stroke={strokeColor}
          strokeWidth="1.5"
        />
      </svg>

      {/* Hover tooltip */}
      {tooltip && (
        <div
          style={{
            position: "absolute",
            pointerEvents: "none",
            zIndex: 200,
            bottom: "calc(100% + 4px)",
            left: `${tooltip.x}px`,
            transform: "translateX(-50%)",
            background: "rgba(15,23,42,0.92)",
            color: "#FFFFFF",
            fontSize: "0.62rem",
            fontFamily: "var(--font-mono, monospace)",
            padding: "3px 7px",
            borderRadius: "5px",
            whiteSpace: "nowrap",
            boxShadow: "0 4px 10px rgba(0,0,0,0.3)",
          }}
        >
          {tooltip.year ? `FY ${tooltip.year}: ` : ""}{fmtShort(tooltip.val)} {currency}
        </div>
      )}
    </div>
  );
}
