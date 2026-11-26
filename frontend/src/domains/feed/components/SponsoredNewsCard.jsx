import React, { useState, useEffect } from "react";
import { ArrowUpRight, Zap, ExternalLink, ShieldCheck } from "lucide-react";

export const DEFAULT_PROMOTED_CAMPAIGNS = [
  {
    id: "nordic-api-pro",
    name: "Nordic Data API",
    tagline: "BRREG Statutory Webhooks",
    desc: "Live corporate filings & bankruptcy monitors directly into ERP systems.",
    cta: "Request API Access",
    logoColor: "#2563EB",
    targetUrl: "https://data.brreg.no",
  },
  {
    id: "visma-connect-pro",
    name: "Visma Connect",
    tagline: "Corporate Accounting Suite",
    desc: "Automated reconciliation between Norwegian bank accounts and statutory ledgers.",
    cta: "Connect ERP",
    logoColor: "#16A34A",
    targetUrl: "https://visma.no",
  },
  {
    id: "nordic-vault-compliance",
    name: "Nordic Vault",
    tagline: "Statutory Bokføringsloven Archive",
    desc: "Tamper-proof financial archive meeting Norwegian accounting standards.",
    cta: "Explore Archive",
    logoColor: "#7C3AED",
    targetUrl: "https://regjeringen.no",
  },
  {
    id: "two-b2b-payments",
    name: "Two B2B Invoicing",
    tagline: "Net 30 Nordic Credit",
    desc: "Instant credit check and risk-free invoice factoring for enterprise trade.",
    cta: "Integrate Now",
    logoColor: "#EA580C",
    targetUrl: "https://two.inc",
  },
];

export default function SponsoredNewsCard({ onOpenAdvertise }) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);

  const campaign = DEFAULT_PROMOTED_CAMPAIGNS[currentIndex] || DEFAULT_PROMOTED_CAMPAIGNS[0];

  useEffect(() => {
    if (isHovered) return;
    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % DEFAULT_PROMOTED_CAMPAIGNS.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [isHovered]);

  return (
    <div
      className="linkedin-card linkedin-sponsored-card"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className="linkedin-sponsored-top-row">
        <span className="sponsored-badge">Promoted</span>
        <button
          type="button"
          className="sponsored-manage-btn"
          onClick={() => onOpenAdvertise?.("create")}
          title="Advertise on Norway Intelligence"
        >
          <Zap size={10} />
          <span>Advertise</span>
        </button>
      </div>

      <div className="linkedin-sponsored-body">
        <div className="sponsored-logo-box" style={{ borderColor: campaign.logoColor }}>
          <span style={{ color: campaign.logoColor, fontWeight: 800, fontSize: "13px" }}>
            {campaign.name.slice(0, 2).toUpperCase()}
          </span>
        </div>

        <div className="sponsored-details">
          <span className="sponsored-name">{campaign.name}</span>
          <span className="sponsored-tagline">{campaign.tagline}</span>
        </div>
      </div>

      <p className="sponsored-desc">{campaign.desc}</p>

      <div className="sponsored-footer">
        <a
          href={campaign.targetUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-sponsored-cta"
        >
          <span>{campaign.cta}</span>
          <ArrowUpRight size={11} />
        </a>
      </div>
    </div>
  );
}
