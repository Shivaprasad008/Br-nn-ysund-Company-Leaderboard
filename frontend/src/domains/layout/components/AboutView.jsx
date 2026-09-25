import React from "react";
import { ShieldCheck, ArrowRight } from "lucide-react";

export default function AboutView({ onNavigateLeaderboard, onNavigateUpload, onAskAI }) {
  return (
    <div className="about-compact-container">
      {/* Header */}
      <div className="about-header">
        <h1 className="about-title">ABOUT NORWAY COMPANY INTELLIGENCE</h1>
        <p className="about-desc">
          Official statutory enterprise analytics and deterministic corporate rankings for the Kingdom of Norway.
        </p>
      </div>

      <div className="about-sections-stack">
        {/* 1. What is it? */}
        <section className="about-block">
          <h3 className="about-block-title">What is it?</h3>
          <p className="about-block-text">
            A company intelligence platform built around verified Norwegian business and financial records submitted directly to Brønnøysundregistrene.
          </p>
        </section>

        {/* 2. How it works */}
        <section className="about-block">
          <h3 className="about-block-title">How it works</h3>
          <ol className="about-ordered-list">
            <li><strong>Collect official data:</strong> Direct ingestion from Enhetsregisteret and Regnskapsregisteret APIs.</li>
            <li><strong>Validate records:</strong> Rigorous quality screening against NGAAP statutory standards.</li>
            <li><strong>Extract financial information:</strong> Deterministic parsing of certified annual revenues and profits.</li>
            <li><strong>Categorize companies:</strong> Industry mapping according to Statistics Norway SN 2007 (NACE).</li>
            <li><strong>Calculate rankings:</strong> Dense revenue ordering without fabricated gaps or speculative metrics.</li>
            <li><strong>Present company intelligence:</strong> Modern high-density leaderboards, maps, and corporate profiles.</li>
          </ol>
        </section>

        {/* 3. What users can do */}
        <section className="about-block">
          <h3 className="about-block-title">What users can do</h3>
          <ul className="about-bullet-list">
            <li>Search companies across all Norwegian legal forms and municipalities.</li>
            <li>Browse certified statutory revenue rankings by sector, year, and currency.</li>
            <li>Compare financial performance, operating profit, and margins across peers.</li>
            <li>View multi-year financial history on interactive company charts.</li>
            <li>Explore verified company registered locations on municipality maps.</li>
            <li>Review official registry events and audit trails directly linked to BRREG.</li>
            <li>Analyze custom uploaded datasets normalized alongside statutory filings.</li>
            <li>Use the AI Assistant for grounded questions verified against real filings.</li>
          </ul>
        </section>

        {/* 4. Data principle */}
        <section className="about-block about-block-highlight">
          <div className="about-highlight-header">
            <ShieldCheck size={16} color="var(--accent-emerald)" />
            <h3 className="about-block-title">Data Principle</h3>
          </div>
          <div className="about-principles-grid">
            <div className="principle-item">
              <strong>Official source data first:</strong> All statutory data is verified against public Norwegian records.
            </div>
            <div className="principle-item">
              <strong>Deterministic calculations:</strong> Rankings and metrics are computed transparently by algorithms.
            </div>
            <div className="principle-item">
              <strong>Transparent methodology:</strong> Extraction fields, tie-breakers, and rules are openly published.
            </div>
            <div className="principle-item">
              <strong>No fabricated financial values:</strong> We never generate synthetic stock prices, intraday estimates, or fake live numbers.
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
