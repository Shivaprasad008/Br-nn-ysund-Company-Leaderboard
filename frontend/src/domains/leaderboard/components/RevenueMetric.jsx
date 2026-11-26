import React from "react";
import { formatCurrency } from "@/api";

export default function RevenueMetric({ revenue, revenueNok, currency = "NOK", financialYear = "2024" }) {
  const isForeign = currency && currency !== "NOK" && revenueNok;

  return (
    <div className="intel-col-revenue">
      <div className="intel-rev-value">
        {isForeign ? formatCurrency(revenueNok, "NOK") : formatCurrency(revenue, currency)}
      </div>
      <div className="intel-rev-fy">
        <span>FY {financialYear || "—"}</span>
        {isForeign ? (
          <span 
            className="intel-rev-orig-badge" 
            title={`Original filing: ${formatCurrency(revenue, currency)} — normalized using Norges Bank annual average exchange rate`}
          >
            orig. {formatCurrency(revenue, currency)}
          </span>
        ) : (
          <span className="intel-rev-cur-tag">NOK</span>
        )}
      </div>
    </div>
  );
}
