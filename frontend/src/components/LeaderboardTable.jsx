import React from "react";
import { formatCurrency } from "../api";
import { ChevronLeft, ChevronRight, ArrowUpRight, Copy, Check, Info } from "lucide-react";

export default function LeaderboardTable({ 
  items, 
  loading, 
  page, 
  totalPages, 
  totalCount, 
  onPageChange, 
  onSelectCompany 
}) {
  const [copiedOrg, setCopiedOrg] = React.useState(null);

  const handleCopy = (org, e) => {
    e.stopPropagation();
    navigator.clipboard.writeText(org);
    setCopiedOrg(org);
    setTimeout(() => setCopiedOrg(null), 1800);
  };

  const getRankClass = (rank) => {
    return "rank-badge rank-default";
  };

  const maxRevenue = React.useMemo(() => {
    return Math.max(...items.map((i) => i.revenue || 0), 1);
  }, [items]);

  return (
    <div>
      <div className="table-container">
        <table className="leaderboard-table">
          <thead>
            <tr>
              <th style={{ width: "60px", textAlign: "center" }}>Rank</th>
              <th>Company & Organization</th>
              <th>Category</th>
              <th>Location</th>
              <th style={{ textAlign: "right" }}>Operating Revenue</th>
              <th style={{ textAlign: "right" }}>Operating Profit</th>
              <th style={{ textAlign: "center" }}>Year</th>
              <th style={{ textAlign: "center" }}>Status</th>
              <th style={{ textAlign: "center", width: "90px" }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan="9" style={{ textAlign: "center", padding: "4rem 2rem", color: "var(--text-muted)" }}>
                  <div className="status-dot" style={{ margin: "0 auto 1rem", width: "10px", height: "10px" }} />
                  Fetching official company filings from Brønnøysundregistrene...
                </td>
              </tr>
            )}

            {!loading && items.length === 0 && (
              <tr>
                <td colSpan="9" style={{ textAlign: "center", padding: "3.5rem 2rem", color: "var(--text-muted)" }}>
                  No companies found matching the selected filters.
                </td>
              </tr>
            )}

            {!loading && items.map((item, index) => (
              <tr 
                key={item.org_number} 
                className={`row-reveal ${item.rank <= 3 ? `row-rank-${item.rank}` : ""}`}
                onClick={() => onSelectCompany(item.org_number)}
                style={{ cursor: "pointer", animationDelay: `${index * 40}ms` }}
              >
                {/* Rank */}
                <td style={{ textAlign: "center" }}>
                  <span className={getRankClass(item.rank)}>
                    {item.rank}
                  </span>
                </td>

                {/* Company Name & Metadata */}
                <td>
                  <div className="company-cell">
                    <div className="company-name">
                      <span>{item.name}</span>
                      <span className="org-form-chip">{item.org_form_code || "AS"}</span>
                    </div>
                    <div className="company-meta-sub">
                      <span>Org.nr {item.org_number}</span>
                      <button 
                        onClick={(e) => handleCopy(item.org_number, e)}
                        title="Copy Organization Number"
                        style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", display: "inline-flex", alignItems: "center" }}
                      >
                        {copiedOrg === item.org_number ? <Check size={12} color="var(--accent-emerald)" /> : <Copy size={12} />}
                      </button>
                    </div>
                  </div>
                </td>

                {/* Category */}
                <td>
                  <span style={{ fontSize: "0.82rem", color: "var(--text-secondary)", fontWeight: 400, letterSpacing: "0.01em" }}>
                    {item.category_name}
                  </span>
                </td>

                {/* Location */}
                <td>
                  <span style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>
                    {item.city || item.municipality || "Norge"}
                  </span>
                </td>

                {/* Operating Revenue */}
                <td style={{ textAlign: "right" }}>
                  <div className="revenue-cell">
                    <div className="revenue-val">
                      {formatCurrency(item.revenue, item.currency)}
                    </div>
                    <div className="revenue-bar-track" title={`${Math.round(((item.revenue || 0) / maxRevenue) * 100)}% of leader revenue`}>
                      <div 
                        className="revenue-bar-fill" 
                        style={{ width: `${Math.max(3, Math.round(((item.revenue || 0) / maxRevenue) * 100))}%` }} 
                      />
                    </div>
                    <div className="revenue-field-indicator">
                      {item.revenue_field_used || "sumDriftsinntekter"}
                    </div>
                  </div>
                </td>

                {/* Operating Profit & Margin */}
                <td style={{ textAlign: "right" }}>
                  <div style={{ fontFamily: "var(--font-mono)", fontWeight: 700, fontSize: "0.95rem", color: item.operating_profit >= 0 ? "var(--accent-emerald)" : "var(--accent-rose)" }}>
                    {item.operating_profit !== null ? formatCurrency(item.operating_profit, item.currency) : "—"}
                  </div>
                  {item.operating_margin_pct !== null && (
                    <div style={{ marginTop: "2px" }}>
                      <span className={`margin-pill ${item.operating_margin_pct >= 0 ? "margin-positive" : "margin-negative"}`}>
                        {item.operating_margin_pct}% margin
                      </span>
                    </div>
                  )}
                </td>

                {/* Financial Year */}
                <td style={{ textAlign: "center" }}>
                  <span style={{ fontFamily: "var(--font-mono)", fontWeight: 700, fontSize: "0.85rem", color: "var(--text-primary)" }}>
                    {item.financial_year}
                  </span>
                  <div style={{ fontSize: "0.68rem", color: "var(--text-muted)" }}>
                    {item.account_type}
                  </div>
                </td>

                {/* Quality Status */}
                <td style={{ textAlign: "center" }}>
                  <span className={`quality-badge quality-${item.extraction_status}`}>
                    {item.extraction_status}
                  </span>
                </td>

                {/* Profile Action */}
                <td style={{ textAlign: "center" }}>
                  <button 
                    className="btn btn-secondary btn-sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectCompany(item.org_number);
                    }}
                  >
                    View <ArrowUpRight size={13} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination Controls */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: "1.25rem", padding: "0 0.5rem" }}>
        <div style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>
          Showing <strong>{items.length}</strong> of <strong>{totalCount}</strong> ranked companies
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
          <button 
            className="btn btn-secondary btn-sm"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            style={{ opacity: page <= 1 ? 0.4 : 1, cursor: page <= 1 ? "not-allowed" : "pointer" }}
          >
            <ChevronLeft size={15} /> Prev
          </button>
          
          <span style={{ fontSize: "0.82rem", color: "var(--text-secondary)", fontFamily: "var(--font-mono)" }}>
            Page {page} of {totalPages}
          </span>

          <button 
            className="btn btn-secondary btn-sm"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            style={{ opacity: page >= totalPages ? 0.4 : 1, cursor: page >= totalPages ? "not-allowed" : "pointer" }}
          >
            Next <ChevronRight size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}
