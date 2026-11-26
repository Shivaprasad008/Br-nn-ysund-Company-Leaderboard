import React from "react";
import { RotateCcw } from "lucide-react";

export const FINANCIAL_TIME_RANGES = [
  "1Y", "3Y", "5Y", "MAX"
];

/**
 * FinancialTimeRangeSelector — Pill-shaped time-range bar inspired by DataFast & Outbid.
 * Supports 1H through MAX with a reset/refresh control.
 */
export default function FinancialTimeRangeSelector({
  activeRange = "MAX",
  onSelectRange,
  onReset,
  disabled = false,
}) {
  return (
    <div className="datafast-time-bar" role="toolbar" aria-label="Time range selector">
      <div className="datafast-time-pills-wrap">
        {FINANCIAL_TIME_RANGES.map((r) => {
          const isActive = activeRange === r;
          return (
            <button
              key={r}
              type="button"
              disabled={disabled}
              className={`datafast-time-pill-btn ${isActive ? "active" : ""}`}
              onClick={() => onSelectRange && onSelectRange(r)}
              title={`View ${r} historical performance`}
            >
              {r}
            </button>
          );
        })}
      </div>

      {onReset && (
        <button
          type="button"
          className="datafast-time-reset-btn"
          onClick={onReset}
          title="Reset to full verified statutory history"
          aria-label="Reset chart range"
        >
          <RotateCcw size={12} strokeWidth={2.1} />
        </button>
      )}
    </div>
  );
}
