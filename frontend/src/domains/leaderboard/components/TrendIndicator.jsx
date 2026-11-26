import React from "react";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

export default function TrendIndicator({ diffPct, label }) {
  if (diffPct === null || diffPct === undefined) {
    return (
      <span className="intel-trend-tag muted" title="Trend data not available">
        <Minus size={11} aria-hidden="true" />
        <span>—</span>
      </span>
    );
  }

  const num = Number(diffPct);
  const isPos = num > 0;
  const isZero = Math.abs(num) < 0.05;

  if (isZero) {
    return (
      <span className="intel-trend-tag neutral" title="Unchanged YoY">
        <Minus size={11} aria-hidden="true" />
        <span>0.0%</span>
      </span>
    );
  }

  return (
    <span
      className={`intel-trend-tag ${isPos ? "pos" : "neg"}`}
      title={label || `${isPos ? "+" : ""}${num.toFixed(1)}%`}
    >
      {isPos ? (
        <TrendingUp size={11} aria-hidden="true" />
      ) : (
        <TrendingDown size={11} aria-hidden="true" />
      )}
      <span>{isPos ? "+" : ""}{num.toFixed(1)}%</span>
    </span>
  );
}
