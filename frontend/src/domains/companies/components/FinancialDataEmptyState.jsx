import React from "react";
import { Info, AlertCircle, Calendar, RefreshCw } from "lucide-react";

/**
 * FinancialDataEmptyState — Grounded, professional messages for missing or sub-annual data.
 */
export default function FinancialDataEmptyState({
  range = "MAX",
  metric = "revenue",
  latestYear = 2025,
  onResetRange,
  type = "insufficient", // "insufficient" | "no-metric" | "error"
}) {
  if (type === "error") {
    return (
      <div className="datafast-empty-box error">
        <AlertCircle size={16} className="text-accent-rose" aria-hidden="true" />
        <div className="datafast-empty-text">
          <strong className="datafast-empty-title">Unable to retrieve financial performance records</strong>
          <p className="datafast-empty-desc">
            Failed to connect to the statutory registry API. Please check your connection or retry.
          </p>
        </div>
        {onResetRange && (
          <button type="button" className="btn btn-secondary btn-xs" onClick={onResetRange}>
            <RefreshCw size={11} /> Retry
          </button>
        )}
      </div>
    );
  }

  if (type === "no-metric") {
    return (
      <div className="datafast-empty-box">
        <Info size={16} className="text-accent-blue" aria-hidden="true" />
        <div className="datafast-empty-text">
          <strong className="datafast-empty-title">Data unavailable for {metric}</strong>
          <p className="datafast-empty-desc">
            Official records for this metric were not reported in statutory annual filings on record with Regnskapsregisteret.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="datafast-empty-box warning">
      <Calendar size={16} className="text-accent-amber" aria-hidden="true" />
      <div className="datafast-empty-text">
        <strong className="datafast-empty-title">{range} historical data unavailable</strong>
        <p className="datafast-empty-desc">
          Semi-annual, quarterly, or intraday financial statements are not on file with Regnskapsregisteret for this reporting period.
          Official Norwegian corporate accounts are certified under Regnskapsloven (NGAAP) on an annual fiscal year basis.
          Showing verified annual accounts for <strong>FY {latestYear}</strong>.
        </p>
      </div>
      {onResetRange && (
        <button
          type="button"
          className="btn btn-secondary btn-xs"
          onClick={() => onResetRange("MAX")}
        >
          View Full History
        </button>
      )}
    </div>
  );
}
