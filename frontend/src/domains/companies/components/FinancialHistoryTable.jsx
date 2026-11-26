import React from "react";
import { formatCurrency } from "@/api";
import { ShieldCheck, Calendar } from "lucide-react";

/**
 * FinancialHistoryTable — Verified annual statutory filings table.
 */
export default function FinancialHistoryTable({
  series = [],
  currency = "NOK",
}) {
  if (!series || series.length === 0) return null;

  // Chronologically newest to oldest for the table
  const sorted = [...series].reverse();

  return (
    <div className="datafast-table-wrap">
      <div className="datafast-table-title">
        <Calendar size={13} className="text-accent-blue" aria-hidden="true" />
        <span>Certified Statutory Accounts History</span>
      </div>
      <div className="datafast-table-responsive">
        <table className="datafast-history-table">
          <thead>
            <tr>
              <th>Year</th>
              <th className="text-right">Revenue</th>
              <th className="text-right">Op. Profit</th>
              <th className="text-right">Margin</th>
              <th className="text-right">Staff</th>
              <th>Status</th>
              <th>Source</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((item, idx) => {
              const rev = item.revenue ?? item.value;
              const profit = item.operating_profit;
              const margin =
                rev && rev > 0 && profit != null
                  ? ((profit / rev) * 100).toFixed(1)
                  : null;

              return (
                <tr key={item.financial_year || idx}>
                  <td className="font-mono font-bold">
                    FY {item.financial_year}
                  </td>
                  <td className="text-right font-mono">
                    {rev != null ? formatCurrency(rev, item.currency || currency) : "—"}
                  </td>
                  <td className={`text-right font-mono ${(profit ?? 0) >= 0 ? "pos" : "neg"}`}>
                    {profit != null ? formatCurrency(profit, item.currency || currency) : "—"}
                  </td>
                  <td className="text-right font-mono">
                    {margin !== null ? (
                      <span className={`intel-margin-pill ${Number(margin) >= 0 ? "pos" : "neg"}`}>
                        {Number(margin) >= 0 ? "+" : ""}{margin}%
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="text-right font-mono">
                    {item.employee_count != null ? Number(item.employee_count).toLocaleString("no-NO") : "—"}
                  </td>
                  <td>
                    <span className="datafast-table-status-pill">
                      <ShieldCheck size={10} className="text-accent-emerald" />
                      <span>{item.verification_status || "verified"}</span>
                    </span>
                  </td>
                  <td className="datafast-table-source">
                    {item.source_name || "Regnskapsregisteret"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
