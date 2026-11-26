import React from "react";
import {
  DollarSign, TrendingUp, Users, Trophy, Activity,
  ArrowUpRight, ArrowDownRight, Minus, ShieldCheck, Calendar
} from "lucide-react";
import { formatCurrency } from "@/api";

/**
 * FinancialKpiSummary — DataFast-inspired KPI summary cards row.
 * Displays bold numbers, subtle percentage movements, and statutory source indicators.
 */
export default function FinancialKpiSummary({
  latestRevenue,
  latestProfit,
  employeeCount,
  nationalRank,
  rankMovement,
  yoyGrowth,
  latestYear,
  currency = "NOK",
  dataPoints = 0,
  verifiedDate = null,
}) {
  const profitMargin =
    latestRevenue && latestRevenue > 0 && latestProfit != null
      ? ((latestProfit / latestRevenue) * 100).toFixed(1)
      : null;

  return (
    <div className="datafast-kpi-grid" role="region" aria-label="Financial KPI Summary">
      {/* 1. LATEST REVENUE */}
      <div className="datafast-kpi-card">
        <div className="datafast-kpi-top">
          <span className="datafast-kpi-title">Latest Revenue</span>
          <DollarSign size={13} className="text-accent-blue" aria-hidden="true" />
        </div>
        <div className="datafast-kpi-value font-mono">
          {latestRevenue != null ? formatCurrency(latestRevenue, currency) : "—"}
        </div>
        <div className="datafast-kpi-sub">
          {yoyGrowth != null ? (
            <span className={`datafast-diff-tag ${yoyGrowth >= 0 ? "pos" : "neg"}`}>
              {yoyGrowth >= 0 ? <ArrowUpRight size={10} /> : <ArrowDownRight size={10} />}
              {yoyGrowth >= 0 ? "+" : ""}{yoyGrowth.toFixed(1)}% YoY
            </span>
          ) : (
            <span className="datafast-diff-tag neutral">
              <Minus size={10} /> Certified filing
            </span>
          )}
          <span className="datafast-kpi-period">{latestYear ? `FY ${latestYear}` : "Latest"}</span>
        </div>
      </div>

      {/* 2. OPERATING PROFIT (EBIT) */}
      <div className="datafast-kpi-card">
        <div className="datafast-kpi-top">
          <span className="datafast-kpi-title">Operating Profit</span>
          <TrendingUp size={13} className="text-accent-emerald" aria-hidden="true" />
        </div>
        <div className={`datafast-kpi-value font-mono ${(latestProfit ?? 0) >= 0 ? "pos" : "neg"}`}>
          {latestProfit != null ? formatCurrency(latestProfit, currency) : "—"}
        </div>
        <div className="datafast-kpi-sub">
          {profitMargin !== null ? (
            <span className={`datafast-diff-tag ${Number(profitMargin) >= 0 ? "pos" : "neg"}`}>
              {profitMargin}% margin
            </span>
          ) : (
            <span className="datafast-diff-tag neutral">EBIT record</span>
          )}
          <span className="datafast-kpi-period">NGAAP Standard</span>
        </div>
      </div>

      {/* 3. PROFIT MARGIN */}
      <div className="datafast-kpi-card">
        <div className="datafast-kpi-top">
          <span className="datafast-kpi-title">Profit Margin</span>
          <Activity size={13} className="text-accent-purple" aria-hidden="true" />
        </div>
        <div className="datafast-kpi-value font-mono">
          {profitMargin !== null ? `${profitMargin}%` : "—"}
        </div>
        <div className="datafast-kpi-sub">
          <span className="datafast-diff-tag neutral">
            {latestProfit != null && (latestProfit >= 0 ? "Profitable" : "Operating loss")}
          </span>
          <span className="datafast-kpi-period">Net ratio</span>
        </div>
      </div>

      {/* 4. EMPLOYEES */}
      <div className="datafast-kpi-card">
        <div className="datafast-kpi-top">
          <span className="datafast-kpi-title">Employees</span>
          <Users size={13} className="text-accent-amber" aria-hidden="true" />
        </div>
        <div className="datafast-kpi-value font-mono">
          {employeeCount != null && employeeCount > 0
            ? Number(employeeCount).toLocaleString("no-NO")
            : "—"}
        </div>
        <div className="datafast-kpi-sub">
          <span className="datafast-diff-tag neutral">Registered staff</span>
          <span className="datafast-kpi-period">Enhetsregisteret</span>
        </div>
      </div>

      {/* 5. NATIONAL RANK */}
      <div className="datafast-kpi-card">
        <div className="datafast-kpi-top">
          <span className="datafast-kpi-title">National Rank</span>
          <Trophy size={13} className="text-accent-cyan" aria-hidden="true" />
        </div>
        <div className="datafast-kpi-value font-mono">
          {nationalRank != null ? `#${nationalRank}` : "—"}
        </div>
        <div className="datafast-kpi-sub">
          {rankMovement != null ? (
            <span className={`datafast-diff-tag ${rankMovement > 0 ? "pos" : rankMovement < 0 ? "neg" : "neutral"}`}>
              {rankMovement > 0 ? (
                <>
                  <ArrowUpRight size={10} /> +{rankMovement} pos
                </>
              ) : rankMovement < 0 ? (
                <>
                  <ArrowDownRight size={10} /> {rankMovement} pos
                </>
              ) : (
                "Unchanged"
              )}
            </span>
          ) : (
            <span className="datafast-diff-tag neutral">Revenue index</span>
          )}
          <span className="datafast-kpi-period">Top ranking</span>
        </div>
      </div>

      {/* 6. VERIFIED STATUTORY STATUS */}
      <div className="datafast-kpi-card datafast-kpi-card-status">
        <div className="datafast-kpi-top">
          <span className="datafast-kpi-title">Statutory Filing</span>
          <ShieldCheck size={13} className="text-accent-emerald" aria-hidden="true" />
        </div>
        <div className="datafast-kpi-value font-mono">
          {latestYear ? `FY ${latestYear}` : "Verified"}
        </div>
        <div className="datafast-kpi-sub">
          <span className="datafast-diff-tag pos">
            <span className="datafast-live-pulse-dot" />
            BRREG Verified
          </span>
          <span className="datafast-kpi-period">
            {dataPoints} {dataPoints === 1 ? "year" : "years"} filed
          </span>
        </div>
      </div>
    </div>
  );
}
