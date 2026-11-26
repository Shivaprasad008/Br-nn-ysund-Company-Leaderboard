import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export default function LeaderboardPagination({
  page,
  totalPages,
  totalCount,
  itemCount,
  onPageChange
}) {
  return (
    <div className="intel-pagination-bar" role="navigation" aria-label="Leaderboard pagination">
      <div className="intel-pagination-label">
        Showing <strong>{itemCount}</strong> of <strong>{totalCount}</strong> ranked companies
      </div>

      <div className="intel-pagination-controls">
        <button
          type="button"
          className="btn-intel-page"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft size={12} aria-hidden="true" />
          <span>Prev</span>
        </button>

        <span className="intel-page-indicator">
          Page {page} of {totalPages || 1}
        </span>

        <button
          type="button"
          className="btn-intel-page"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          aria-label="Next page"
        >
          <span>Next</span>
          <ChevronRight size={12} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
