import React from "react";
import { ShieldCheck } from "lucide-react";
import { formatCurrency } from "@/api";

/**
 * FinancialChartTooltip — Interactive floating hover tooltip for DataFast stock chart.
 */
export default function FinancialChartTooltip({
  x,
  y,
  maxWidth,
  year,
  periodLabel,
  value,
  metric,
  currency = "NOK",
  diffPct = null,
  source = "Regnskapsregisteret",
  verificationStatus = "verified",
}) {
  const isRank = metric === "rank";
  const isEmployees = metric === "employees";

  let formattedVal;
  if (value == null) {
    formattedVal = "Not Available";
  } else if (isRank) {
    formattedVal = `#${value}`;
  } else if (isEmployees) {
    formattedVal = `${Number(value).toLocaleString("no-NO")} Staff`;
  } else {
    formattedVal = formatCurrency(value, currency);
  }

  const metricLabel =
    metric === "rank"
      ? "National Rank"
      : metric === "employees"
      ? "Employees"
      : metric === "profit"
      ? "Operating Profit"
      : "Annual Revenue";

  return (
    <div
      className="datafast-tooltip-card"
      style={{
        left: Math.min(x + 12, maxWidth - 180),
        top: Math.max(y - 70, 8),
      }}
      role="tooltip"
      aria-hidden="false"
    >
      <div className="datafast-tooltip-header">
        <span className="datafast-tooltip-period font-mono">
          {periodLabel ? `${periodLabel} (FY ${year})` : `FY ${year}`}
        </span>
        <span className="datafast-tooltip-badge">
          <ShieldCheck size={10} className="text-accent-emerald" />
          <span>{verificationStatus === "verified" ? "BRREG" : "Reported"}</span>
        </span>
      </div>

      <div className="datafast-tooltip-body">
        <span className="datafast-tooltip-metric-label">{metricLabel}:</span>
        <strong className="datafast-tooltip-metric-val font-mono">{formattedVal}</strong>
      </div>

      {diffPct !== null && diffPct !== undefined && (
        <div className="datafast-tooltip-change-row">
          <span className="datafast-tooltip-change-label">Change:</span>
          <span className={`datafast-tooltip-change-val font-mono ${Number(diffPct) >= 0 ? "pos" : "neg"}`}>
            {Number(diffPct) >= 0 ? `+${diffPct}%` : `${diffPct}%`}
          </span>
        </div>
      )}

      <div className="datafast-tooltip-footer">
        <span>Source: {source}</span>
      </div>
    </div>
  );
}
