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

      {/* Platform Governance & Rules Section */}
      <div className="methodology-rules-section" style={{ marginTop: "1.5rem" }}>
        <h3 className="step-title" style={{ fontSize: "1rem", marginBottom: "0.75rem" }}>
          Platform Governance & Official Ranking Rules
        </h3>
        <div className="about-principles-grid">
          <div className="principle-item">
            <strong>1. Strictly Validated Financial Data:</strong> Official revenue rankings are derived exclusively from verified statutory annual accounts on file with Regnskapsregisteret.
          </div>
          <div className="principle-item">
            <strong>2. Total Separation of Sponsorship:</strong> Sponsored placements and advertisements are labeled explicitly and have zero influence on leaderboard rankings.
          </div>
          <div className="principle-item">
            <strong>3. Mandatory Staging & Ingestion Checks:</strong> All uploaded datasets undergo schema validation, currency checks, and anomaly screening prior to commitment.
          </div>
          <div className="principle-item">
            <strong>4. Auditable Quality Reports:</strong> Corrections and statutory data reconciliations follow an immutable, timestamped event log linked to Brønnøysundregistrene.
          </div>
          <div className="principle-item">
            <strong>5. Documented Currency Normalization:</strong> Cross-currency analyses utilize official Norges Bank annual exchange rates; native currencies are preserved in raw records.
          </div>
          <div className="principle-item">
            <strong>6. Transparent Access & Responsibilities:</strong> User session roles, advertiser submission policies, and researcher terms of use are auditable and non-discriminatory.
          </div>
        </div>
      </div>
    </div>
  );
}
