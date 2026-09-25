import React from "react";
import { AlertTriangle } from "lucide-react";

export default function MethodologyView() {
  const steps = [
    {
      num: "01",
      title: "DATA COLLECTION",
      desc: "Official BRREG company and financial records are collected directly from public Norwegian government registers (Enhetsregisteret and Regnskapsregisteret).",
    },
    {
      num: "02",
      title: "DATA VALIDATION",
      desc: "Records are checked for completeness, reporting period, accounting standard compliance (NGAAP), and source verification status.",
    },
    {
      num: "03",
      title: "REVENUE EXTRACTION",
      desc: "Operating revenue is deterministically extracted from verified statutory accounts using standardized GAAP accounting fields (sumDriftsinntekter with salgsinntekter fallback).",
    },
    {
      num: "04",
      title: "CATEGORY MAPPING",
      desc: "Companies are mapped to objective commercial business sectors using Statistics Norway (SSB) 5-digit SN 2007 / NACE Rev. 2 classifications.",
    },
    {
      num: "05",
      title: "RANKING",
      desc: "Companies are ranked deterministically by comparable certified annual reported revenue, with strict tie-breaking rules based on operating margin.",
    },
    {
      num: "06",
      title: "TRACEABILITY",
      desc: "Every financial figure remains immutably linked to its certified source filing, reporting fiscal year, and official register checksum.",
    },
  ];

  return (
    <div className="methodology-compact-container">
      {/* Page Header */}
      <div className="methodology-header">
        <h1 className="methodology-title">Ranking Methodology</h1>
        <p className="methodology-subtitle">
          A deterministic, 6-step processing pipeline transforming official statutory Brønnøysundregistrene data into verified enterprise revenue intelligence.
        </p>
      </div>

      {/* 6 Step-by-Step Cards */}
      <div className="methodology-steps-grid">
        {steps.map((step) => (
          <div className="methodology-step-card" key={step.num}>
            <div className="step-number-badge font-mono">{step.num}</div>
            <div className="step-content">
              <h3 className="step-title">{step.title}</h3>
              <p className="step-desc">{step.desc}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Compact Data Limitations Section */}
      <div className="methodology-limitations-strip">
        <div className="limitations-header">
          <AlertTriangle size={15} color="var(--accent-amber)" />
          <h4 className="limitations-title">Data Limitations</h4>
        </div>
        <p className="limitations-body">
          Regnskapsregisteret records certified annual statutory filings. Intraday trading, hourly stock tickers, and synthetic minute-level estimates do not exist for private enterprises and are never fabricated. All rankings reflect statutory historical accounting years.
        </p>
      </div>
    </div>
  );
}
