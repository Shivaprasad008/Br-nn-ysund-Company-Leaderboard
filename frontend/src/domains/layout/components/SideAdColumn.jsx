import React, { useState } from "react";
import {
  ArrowUpRight, Database, Globe, Shield, Zap, BarChart3,
  Lock, Cpu, TrendingUp, FileText, Building2
} from "lucide-react";

/**
 * SideAdColumn — compact company advertisement cards for left/right gutters.
 * Each card: ~240px wide × 140px tall, unique color identity, polished.
 */

const AD_CARDS = [
  {
    id: "nordic-api",
    icon: Database,
    name: "Nordic Data API",
    tagline: "BRREG Webhooks",
    desc: "Live corporate filings & bankruptcy alerts into Visma, SAP, Salesforce.",
    cta: "Get API Access",
    colorKey: "blue",
    bg: "rgba(37,99,235,0.06)",
    border: "rgba(37,99,235,0.18)",
    iconBg: "rgba(37,99,235,0.12)",
    iconColor: "#2563EB",
    tagColor: "#2563EB",
    ctaColor: "#2563EB",
  },
  {
    id: "visma-connect",
    icon: Shield,
    name: "Visma Connect",
    tagline: "Accounting Suite",
    desc: "Automate Norwegian GAAP reconciliation with real-time BRREG feeds.",
    cta: "Try Free Trial",
    colorKey: "purple",
    bg: "rgba(124,58,237,0.06)",
    border: "rgba(124,58,237,0.18)",
    iconBg: "rgba(124,58,237,0.12)",
    iconColor: "#7C3AED",
    tagColor: "#7C3AED",
    ctaColor: "#7C3AED",
  },
  {
    id: "fintrack-no",
    icon: TrendingUp,
    name: "FinTrack.no",
    tagline: "Revenue Analytics",
    desc: "Benchmark your company's growth against Norwegian industry peers.",
    cta: "Compare Now",
    colorKey: "green",
    bg: "rgba(16,185,129,0.06)",
    border: "rgba(16,185,129,0.18)",
    iconBg: "rgba(16,185,129,0.12)",
    iconColor: "#059669",
    tagColor: "#059669",
    ctaColor: "#059669",
  },
  {
    id: "complianceos",
    icon: FileText,
    name: "ComplianceOS",
    tagline: "Due Diligence",
    desc: "Instant risk scoring on 900k+ Norwegian registered enterprises.",
    cta: "Start Screening",
    colorKey: "rose",
    bg: "rgba(225,29,72,0.06)",
    border: "rgba(225,29,72,0.18)",
    iconBg: "rgba(225,29,72,0.12)",
    iconColor: "#DC2626",
    tagColor: "#DC2626",
    ctaColor: "#DC2626",
  },
  {
    id: "taxlink",
    icon: Globe,
    name: "TaxLink Norway",
    tagline: "VAT & Filing",
    desc: "Automated MVA reports and Altinn submissions for accountants.",
    cta: "Learn More",
    colorKey: "amber",
    bg: "rgba(217,119,6,0.06)",
    border: "rgba(217,119,6,0.18)",
    iconBg: "rgba(217,119,6,0.12)",
    iconColor: "#D97706",
    tagColor: "#D97706",
    ctaColor: "#D97706",
  },
  {
    id: "databridge",
    icon: Cpu,
    name: "DataBridge AS",
    tagline: "ERP Integration",
    desc: "Sync Brønnøysund registry changes directly into your data warehouse.",
    cta: "Book Demo",
    colorKey: "cyan",
    bg: "rgba(8,145,178,0.06)",
    border: "rgba(8,145,178,0.18)",
    iconBg: "rgba(8,145,178,0.12)",
    iconColor: "#0891B2",
    tagColor: "#0891B2",
    ctaColor: "#0891B2",
  },
  {
    id: "creditwire",
    icon: Lock,
    name: "CreditWire.no",
    tagline: "Credit Scoring",
    desc: "Real-time creditworthiness scoring based on statutory annual reports.",
    cta: "Run Check",
    colorKey: "slate",
    bg: "rgba(100,116,139,0.06)",
    border: "rgba(100,116,139,0.18)",
    iconBg: "rgba(100,116,139,0.12)",
    iconColor: "#475569",
    tagColor: "#475569",
    ctaColor: "#475569",
  },
  {
    id: "growthmetrics",
    icon: BarChart3,
    name: "GrowthMetrics",
    tagline: "Market Intel",
    desc: "Sector revenue benchmarks and competitive intelligence for Norway.",
    cta: "View Reports",
    colorKey: "orange",
    bg: "rgba(234,88,12,0.06)",
    border: "rgba(234,88,12,0.18)",
    iconBg: "rgba(234,88,12,0.12)",
    iconColor: "#EA580C",
    tagColor: "#EA580C",
    ctaColor: "#EA580C",
  },
];

function AdCard({ card, side }) {
  const [hovered, setHovered] = useState(false);
  const Icon = card.icon;

  return (
    <div
      className="side-ad-card"
      style={{
        background: hovered
          ? card.bg.replace("0.06", "0.10")
          : card.bg,
        borderColor: hovered ? card.iconColor : card.border,
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      role="complementary"
      aria-label={`Sponsored: ${card.name}`}
    >
      {/* Ad Label */}
      <span className="side-ad-label">SPONSORED</span>

      {/* Icon + Name Row */}
      <div className="side-ad-header">
        <div
          className="side-ad-icon-box"
          style={{ background: card.iconBg, color: card.iconColor }}
        >
          <Icon size={14} strokeWidth={2} />
        </div>
        <div className="side-ad-name-col">
          <span className="side-ad-name">{card.name}</span>
          <span
            className="side-ad-tagline"
            style={{ color: card.tagColor }}
          >
            {card.tagline}
          </span>
        </div>
      </div>

      {/* Description */}
      <p className="side-ad-desc">{card.desc}</p>

      {/* CTA */}
      <button
        className="side-ad-cta"
        style={{ color: card.ctaColor, borderColor: card.border }}
        type="button"
        aria-label={`${card.cta} — ${card.name}`}
      >
        <span>{card.cta}</span>
        <ArrowUpRight size={10} strokeWidth={2.2} />
      </button>
    </div>
  );
}

/**
 * SideAdColumn — renders a vertical stack of compact ad cards.
 * @param {("left"|"right")} side
 * @param {boolean} sticky - whether to use sticky positioning
 */
export default function SideAdColumn({ side = "left", sticky = true }) {
  // Left column shows cards 0-3, right column shows 4-7
  const cards = side === "left" ? AD_CARDS.slice(0, 4) : AD_CARDS.slice(4, 8);

  return (
    <aside
      className={`side-ad-column side-ad-${side}`}
      aria-label={`${side === "left" ? "Left" : "Right"} advertisement panel`}
    >
      <div className={sticky ? "side-ad-sticky" : ""}>
        <div className="side-ad-section-label">ADVERTISEMENT</div>
        <div className="side-ad-cards-stack">
          {cards.map((card) => (
            <AdCard key={card.id} card={card} side={side} />
          ))}
        </div>
      </div>
    </aside>
  );
}
