import React from "react";
import { DollarSign, TrendingUp, Users, Trophy } from "lucide-react";

export const FINANCIAL_METRIC_OPTIONS = [
  { id: "revenue", label: "Revenue", icon: DollarSign, description: "Official statutory annual turnover" },
  { id: "profit", label: "Operating Profit", icon: TrendingUp, description: "Operating earnings before tax (EBIT)" },
  { id: "employees", label: "Employees", icon: Users, description: "Registered headcount in Enhetsregisteret" },
  { id: "rank", label: "National Rank", icon: Trophy, description: "Position in national revenue leaderboard" },
];

/**
 * FinancialMetricSelector — Metric tab pills with icons and active status.
 */
export default function FinancialMetricSelector({
  activeMetric = "revenue",
  onSelectMetric,
  availableMetrics = {},
  disabled = false,
}) {
  return (
    <div className="datafast-metric-selector" role="tablist" aria-label="Financial metric selection">
      {FINANCIAL_METRIC_OPTIONS.map((metric) => {
        const Icon = metric.icon;
        const isActive = activeMetric === metric.id;
        const isAvailable = availableMetrics[metric.id] !== false;

        return (
          <button
            key={metric.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            disabled={disabled}
            className={`datafast-metric-pill ${isActive ? "active" : ""} ${!isAvailable ? "unavailable" : ""}`}
            onClick={() => onSelectMetric && onSelectMetric(metric.id)}
            title={!isAvailable ? `${metric.label} not on record` : metric.description}
          >
            <Icon size={13} className="datafast-metric-icon" strokeWidth={1.9} aria-hidden="true" />
            <span className="datafast-metric-label">{metric.label}</span>
            {!isAvailable && <span className="datafast-metric-badge-na">N/A</span>}
          </button>
        );
      })}
    </div>
  );
}
