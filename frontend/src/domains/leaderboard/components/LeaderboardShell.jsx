import React from "react";
import LeaderboardHeader from "./LeaderboardHeader";
import LeaderboardFilters from "./LeaderboardFilters";
import LeaderboardRow from "./LeaderboardRow";
import LeaderboardPagination from "./LeaderboardPagination";

export default function LeaderboardShell({
  items = [],
  loading,
  page,
  totalPages,
  totalCount,
  onPageChange,
  onSelectCompany,
  // Filter props
  searchQuery,
  onSearchChange,
  selectedCategory,
  onCategoryChange,
  categories,
  selectedYear,
  onYearChange,
  years,
  selectedMunicipality,
  onMunicipalityChange,
  municipalities,
  selectedCurrency,
  onCurrencyChange,
  rankingView = "latest_available",
  onRankingViewChange,
  accountScope = "entity",
  onAccountScopeChange,
  onResetFilters,
  hasActiveFilters,
  onSelectView,
}) {
  return (
    <div className="leaderboard-shell-container" id="leaderboard">
      {/* 1. Compact Ranking Toolbar & Advanced Filters */}
      <LeaderboardFilters
        searchQuery={searchQuery}
        onSearchChange={onSearchChange}
        selectedCategory={selectedCategory}
        onCategoryChange={onCategoryChange}
        categories={categories}
        selectedYear={selectedYear}
        onYearChange={onYearChange}
        years={years}
        selectedMunicipality={selectedMunicipality}
        onMunicipalityChange={onMunicipalityChange}
        municipalities={municipalities}
        selectedCurrency={selectedCurrency}
        onCurrencyChange={onCurrencyChange}
        rankingView={rankingView}
        onRankingViewChange={onRankingViewChange}
        accountScope={accountScope}
        onAccountScopeChange={onAccountScopeChange}
        onReset={onResetFilters}
        hasActiveFilters={hasActiveFilters}
        totalCount={totalCount}
        onSelectView={onSelectView}
      />

      {/* 3. Terminal Data Table Surface */}
      <div className="intel-terminal-surface">
        {/* Column Headers */}
        <div className="intel-terminal-header-row">
          <div className="intel-col-rank">#</div>
          <div className="intel-col-company">COMPANY</div>
          <div className="intel-col-entity">ENTITY FORM</div>
          <div className="intel-col-meta">INDUSTRY & LOCATION</div>
          <div className="intel-col-revenue">REVENUE</div>
          <div className="intel-col-growth">GROWTH / MARGIN</div>
          <div className="intel-col-employees">STAFF</div>
          <div className="intel-col-action"></div>
        </div>

        {/* Loading State */}
        {loading && (
          <div className="intel-terminal-state">
            <div className="status-dot-pulse" />
            <span>Loading verified Brønnøysund accounts & intelligence…</span>
          </div>
        )}

        {/* Empty State */}
        {!loading && items.length === 0 && (
          <div className="intel-terminal-state">
            <span>No certified enterprises match your selected filter criteria.</span>
          </div>
        )}

        {/* Rows Feed */}
        {!loading && items.length > 0 && (
          <div className="intel-rows-container">
            {items.map((item) => (
              <LeaderboardRow
                key={item.org_number}
                item={item}
                onSelectCompany={onSelectCompany}
              />
            ))}
          </div>
        )}

        {/* 4. Compact Pagination */}
        <LeaderboardPagination
          page={page}
          totalPages={totalPages}
          totalCount={totalCount}
          itemCount={items.length}
          onPageChange={onPageChange}
        />
      </div>
    </div>
  );
}
