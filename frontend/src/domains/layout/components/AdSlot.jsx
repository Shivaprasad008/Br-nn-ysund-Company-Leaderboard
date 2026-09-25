import React, { useState } from "react";
import { ArrowUpRight, Building2, Info, X } from "lucide-react";

/**
 * AdSlot — Standard IAB 970x90 / 728x90 Sample Advertisement Banner.
 * Positioned cleanly between Company Performance Flow and Leaderboard.
 */
export default function AdSlot({
  slotId = "default-slot",
  variant = "horizontal",
  children,
  className = "",
}) {
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <aside
      className={`ad-slot-wrapper ${variant} ${className}`}
      aria-label="Advertisement Space"
    >
      <div className="ad-slot-container" id={`ad-${slotId}`}>
        <div className="ad-slot-header-tags">
          <span className="ad-slot-badge">ADVERTISEMENT</span>
          <span className="ad-slot-spec">SAMPLE PLACEMENT · 970×90 IAB</span>
        </div>

        {children ? (
          <div className="ad-slot-content">{children}</div>
        ) : (
          <div
            className="sample-ad-banner"
            onClick={() => setModalOpen(true)}
            role="button"
            tabIndex={0}
            title="Sample Advertisement Banner — Click for ad specifications"
          >
            {/* Left: Brand / Logo Symbol */}
            <div className="sample-ad-logo-wrap">
              <div className="sample-ad-logo">
                <Building2 size={15} strokeWidth={2.2} />
              </div>
              <div className="sample-ad-brand-text">
                <span className="sample-ad-brand-name">NORDIC DATA API</span>
                <span className="sample-ad-brand-sub">ERP & CRM CONNECTOR</span>
              </div>
            </div>

            {/* Center: Compelling Enterprise Ad Copy */}
            <div className="sample-ad-copy">
              <strong className="sample-ad-title">
                Automate Due Diligence & Accounting Audits with Live Brønnøysund Webhooks
              </strong>
              <p className="sample-ad-desc">
                Sync verified Norwegian corporate filings, NGAAP balance sheets, and real-time bankruptcy alerts directly into Visma, SAP, and Salesforce.
              </p>
            </div>

            {/* Right: CTA Button & Sponsor Info */}
            <div className="sample-ad-cta-col">
              <button
                type="button"
                className="sample-ad-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  setModalOpen(true);
                }}
              >
                <span>Request API Demo</span>
                <ArrowUpRight size={11} strokeWidth={2.4} />
              </button>
              <span className="sample-ad-sponsor-link">
                Sponsored · partner.nordicdata.no
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Info Dialog for Sample Ad Unit */}
      {modalOpen && (
        <div className="sample-ad-modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="sample-ad-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="sample-ad-modal-header">
              <div className="sample-ad-modal-title-row">
                <Info size={15} color="var(--accent-blue)" />
                <h4>Sample Advertising Placement</h4>
              </div>
              <button
                type="button"
                className="sample-ad-modal-close"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
              >
                <X size={15} />
              </button>
            </div>
            <div className="sample-ad-modal-body">
              <p>
                This is a reserved <strong>IAB Standard 970×90 / 728×90 Leaderboard banner</strong> position designed for B2B financial services, enterprise software, accounting tools, and data partners.
              </p>
              <div className="sample-ad-specs-grid">
                <div><strong>Placement:</strong> Homepage Top Strip</div>
                <div><strong>Targeting:</strong> Norwegian Financial Decision Makers</div>
                <div><strong>Standard Formats:</strong> 970×90, 728×90, 320×100</div>
                <div><strong>Supported Media:</strong> HTML5, Static, Rich Media</div>
              </div>
              <p style={{ fontSize: "0.78rem", color: "var(--text-muted)", marginTop: "0.5rem" }}>
                To book this ad slot or integrate custom sponsored data placements, contact <strong>partnerships@norwayintelligence.no</strong>.
              </p>
            </div>
            <div className="sample-ad-modal-footer">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setModalOpen(false)}
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
