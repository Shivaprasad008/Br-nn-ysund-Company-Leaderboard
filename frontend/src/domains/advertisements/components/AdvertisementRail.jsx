import React, { useState, useEffect } from "react";
import {
  Database, Shield, TrendingUp, FileText, Globe, Cpu, Lock,
  BarChart3, Building2, Zap, ShieldCheck, Activity, Award,
  Sparkles, Layers, Search, Radio, CreditCard, Leaf
} from "lucide-react";
import RotatingAdvertisement from "./RotatingAdvertisement";
import AdvertisementSlot from "./AdvertisementSlot";
import { fetchActiveAds } from "../api";

/**
 * Enterprise B2B Norwegian advertisement campaigns categorized by domain.
 * Distinct pastel themes ensure each advertisement has a unique visual identity:
 * - Blue, Purple, Green, Pink, Amber, Cyan, Orange, Slate
 */
export const DEFAULT_LEFT_CAMPAIGNS = [
  // Slot 1: Data & API Infrastructure (Blue / Cyan)
  [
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
      targetUrl: "https://data.brreg.no",
    },
    {
      id: "altinn-sync-pro",
      icon: Zap,
      name: "AltinnSync Pro",
      tagline: "Automated Filings",
      desc: "Direct Altinn REST API pipeline for statutory MVA and annual report filings.",
      cta: "Explore API",
      colorKey: "cyan",
      bg: "rgba(8,145,178,0.06)",
      border: "rgba(8,145,178,0.18)",
      iconBg: "rgba(8,145,178,0.12)",
      iconColor: "#0891B2",
      tagColor: "#0891B2",
      ctaColor: "#0891B2",
      targetUrl: "https://altinn.no",
    },
  ],

  // Slot 2: Corporate ERP & Accounting (Green / Emerald)
  [
    {
      id: "visma-connect",
      icon: Shield,
      name: "Visma Connect",
      tagline: "Accounting Suite",
      desc: "Instant synchronization between Norwegian bank accounts and statutory ledger.",
      cta: "Connect ERP",
      colorKey: "green",
      bg: "rgba(22,163,74,0.06)",
      border: "rgba(22,163,74,0.18)",
      iconBg: "rgba(22,163,74,0.12)",
      iconColor: "#16A34A",
      tagColor: "#16A34A",
      ctaColor: "#16A34A",
      targetUrl: "https://visma.no",
    },
    {
      id: "tripletex-bridge",
      icon: TrendingUp,
      name: "Tripletex Bridge",
      tagline: "Salary & MVA",
      desc: "Automate A-melding reports and statutory employer contributions directly.",
      cta: "Learn More",
      colorKey: "emerald",
      bg: "rgba(16,185,129,0.06)",
      border: "rgba(16,185,129,0.18)",
      iconBg: "rgba(16,185,129,0.12)",
      iconColor: "#059669",
      tagColor: "#059669",
      ctaColor: "#059669",
      targetUrl: "https://tripletex.no",
    },
  ],

  // Slot 3: Statutory Compliance & Archive (Slate / Indigo)
  [
    {
      id: "nordic-vault",
      icon: Lock,
      name: "Nordic Vault",
      tagline: "Statutory Archive",
      desc: "Tamper-proof financial archive meeting Norwegian bokføringsloven rules.",
      cta: "Start Trial",
      colorKey: "slate",
      bg: "rgba(100,116,139,0.06)",
      border: "rgba(100,116,139,0.18)",
      iconBg: "rgba(100,116,139,0.12)",
      iconColor: "#475569",
      tagColor: "#475569",
      ctaColor: "#475569",
      targetUrl: "https://regjeringen.no",
    },
    {
      id: "fiken-sync",
      icon: FileText,
      name: "Fiken SmartSync",
      tagline: "SME Reporting",
      desc: "Zero-effort annual financial statements for Norwegian small commercial AS.",
      cta: "View Demo",
      colorKey: "indigo",
      bg: "rgba(79,70,229,0.06)",
      border: "rgba(79,70,229,0.18)",
      iconBg: "rgba(79,70,229,0.12)",
      iconColor: "#4F46E5",
      tagColor: "#4F46E5",
      ctaColor: "#4F46E5",
      targetUrl: "https://fiken.no",
    },
  ],

  // Slot 4: FinTech & B2B Billing (Pink / Rose / Cyan)
  [
    {
      id: "vipps-business",
      icon: CreditCard,
      name: "Vipps Corporate",
      tagline: "B2B Recurring",
      desc: "Automated recurring e-invoicing directly integrated with Norwegian BankID.",
      cta: "Activate Vipps",
      colorKey: "pink",
      bg: "rgba(236,72,153,0.06)",
      border: "rgba(236,72,153,0.18)",
      iconBg: "rgba(236,72,153,0.12)",
      iconColor: "#EC4899",
      tagColor: "#EC4899",
      ctaColor: "#EC4899",
      targetUrl: "https://vipps.no",
    },
    {
      id: "two-payments",
      icon: Zap,
      name: "Two B2B Invoicing",
      tagline: "Net 30 Credit",
      desc: "Instant credit check and risk-free invoice factoring for Nordic e-commerce.",
      cta: "Integrate Now",
      colorKey: "rose",
      bg: "rgba(244,63,94,0.06)",
      border: "rgba(244,63,94,0.18)",
      iconBg: "rgba(244,63,94,0.12)",
      iconColor: "#F43F5E",
      tagColor: "#F43F5E",
      ctaColor: "#F43F5E",
      targetUrl: "https://two.inc",
    },
    {
      id: "dnb-connect-api",
      icon: Building2,
      name: "DNB Open Banking",
      tagline: "Treasury Feeds",
      desc: "Direct corporate bank reconciliation feeds for CFOs and accounting teams.",
      cta: "Request Key",
      colorKey: "cyan",
      bg: "rgba(8,145,178,0.06)",
      border: "rgba(8,145,178,0.18)",
      iconBg: "rgba(8,145,178,0.12)",
      iconColor: "#0891B2",
      tagColor: "#0891B2",
      ctaColor: "#0891B2",
      targetUrl: "https://dnb.no",
    },
  ],
];

export const DEFAULT_RIGHT_CAMPAIGNS = [
  // Slot 1: Market Intelligence & Deals (Amber / Purple)
  [
    {
      id: "profftracker",
      icon: TrendingUp,
      name: "ProffTracker",
      tagline: "Market Share",
      desc: "Track market share shifts and top enterprise revenue growth in Scandinavia.",
      cta: "Track Market",
      colorKey: "amber",
      bg: "rgba(217,119,6,0.06)",
      border: "rgba(217,119,6,0.18)",
      iconBg: "rgba(217,119,6,0.12)",
      iconColor: "#D97706",
      tagColor: "#D97706",
      ctaColor: "#D97706",
      targetUrl: "https://proff.no",
    },
    {
      id: "nordic-ma-hub",
      icon: Building2,
      name: "Nordic M&A Hub",
      tagline: "Deal Intelligence",
      desc: "Verified transaction comps and EV/EBITDA multiples for Norwegian deals.",
      cta: "Access M&A",
      colorKey: "purple",
      bg: "rgba(124,58,237,0.06)",
      border: "rgba(124,58,237,0.18)",
      iconBg: "rgba(124,58,237,0.12)",
      iconColor: "#7C3AED",
      tagColor: "#7C3AED",
      ctaColor: "#7C3AED",
      targetUrl: "https://oslobors.no",
    },
  ],

  // Slot 2: Corporate Legal & Governance (Purple / Blue)
  [
    {
      id: "advokat-nordic",
      icon: Building2,
      name: "Advokat Nordic",
      tagline: "Corporate Counsel",
      desc: "Specialized legal counsel on Norwegian company law & statutory compliance.",
      cta: "Consult Now",
      colorKey: "purple",
      bg: "rgba(124,58,237,0.06)",
      border: "rgba(124,58,237,0.18)",
      iconBg: "rgba(124,58,237,0.12)",
      iconColor: "#7C3AED",
      tagColor: "#7C3AED",
      ctaColor: "#7C3AED",
      targetUrl: "https://advokatforeningen.no",
    },
    {
      id: "aksjebok-no",
      icon: FileText,
      name: "Aksjebok.no",
      tagline: "Cap Table Engine",
      desc: "Digital shareholder register compliant with Norwegian AS requirements.",
      cta: "Open Register",
      colorKey: "blue",
      bg: "rgba(37,99,235,0.06)",
      border: "rgba(37,99,235,0.18)",
      iconBg: "rgba(37,99,235,0.12)",
      iconColor: "#2563EB",
      tagColor: "#2563EB",
      ctaColor: "#2563EB",
      targetUrl: "https://aksjebok.no",
    },
  ],

  // Slot 3: Tax & Credit Technology (Amber / Orange)
  [
    {
      id: "taxlink",
      icon: Globe,
      name: "TaxLink Norway",
      tagline: "VAT & Filing",
      desc: "Automated MVA reports and Altinn submissions for certified accountants.",
      cta: "Learn More",
      colorKey: "amber",
      bg: "rgba(217,119,6,0.06)",
      border: "rgba(217,119,6,0.18)",
      iconBg: "rgba(217,119,6,0.12)",
      iconColor: "#D97706",
      tagColor: "#D97706",
      ctaColor: "#D97706",
      targetUrl: "https://skatteetaten.no",
    },
    {
      id: "scandi-credit",
      icon: BarChart3,
      name: "ScandiCredit Risk",
      tagline: "Credit Scoring",
      desc: "Predictive bankruptcy scoring and payment default monitors for Nordic firms.",
      cta: "Check Risk",
      colorKey: "orange",
      bg: "rgba(234,88,12,0.06)",
      border: "rgba(234,88,12,0.18)",
      iconBg: "rgba(234,88,12,0.12)",
      iconColor: "#EA580C",
      tagColor: "#EA580C",
      ctaColor: "#EA580C",
      targetUrl: "https://bisnode.no",
    },
  ],

  // Slot 4: Sustainability & ESG Compliance (Green / Cyan / Amber)
  [
    {
      id: "nordic-green-esg",
      icon: Leaf,
      name: "Nordic Green ESG",
      tagline: "CSRD Compliance",
      desc: "Corporate sustainability reporting compliant with EU CSRD and Åpenhetsloven.",
      cta: "Start Audit",
      colorKey: "green",
      bg: "rgba(16,185,129,0.06)",
      border: "rgba(16,185,129,0.18)",
      iconBg: "rgba(16,185,129,0.12)",
      iconColor: "#059669",
      tagColor: "#059669",
      ctaColor: "#059669",
      targetUrl: "https://miljodirektoratet.no",
    },
    {
      id: "klimastatus-as",
      icon: Activity,
      name: "Klimastatus AS",
      tagline: "Carbon Ledger",
      desc: "Scope 1-3 carbon accounting directly linked to Norwegian company register.",
      cta: "View Ledger",
      colorKey: "cyan",
      bg: "rgba(8,145,178,0.06)",
      border: "rgba(8,145,178,0.18)",
      iconBg: "rgba(8,145,178,0.12)",
      iconColor: "#0891B2",
      tagColor: "#0891B2",
      ctaColor: "#0891B2",
      targetUrl: "https://klimastatus.no",
    },
    {
      id: "ecofiling-nordic",
      icon: ShieldCheck,
      name: "EcoFiling Nordic",
      tagline: "Green Taxonomy",
      desc: "Verified EU Taxonomy reporting integrated with Regnskapsregisteret filings.",
      cta: "Read Guide",
      colorKey: "amber",
      bg: "rgba(217,119,6,0.06)",
      border: "rgba(217,119,6,0.18)",
      iconBg: "rgba(217,119,6,0.12)",
      iconColor: "#D97706",
      tagColor: "#D97706",
      ctaColor: "#D97706",
      targetUrl: "https://regjeringen.no",
    },
  ],
];

/**
 * AdvertisementRail — Dedicated side advertising rail (left or right).
 *
 * Responsibilities:
 * - Stacks 4 rotating ad slots + 1 available ad slot + CTA button
 * - Sticks gracefully to viewport alongside central leaderboard up to the map
 * - Integrates live campaigns from backend API
 * - Maintains fixed geometry for zero layout shift
 */
export default function AdvertisementRail({
  side = "left",
  sticky = true,
  interval = 5000,
  modalOpen = false,
  onOpenAdvertise = null,
}) {
  const [liveSlots, setLiveSlots] = useState(
    side === "left" ? DEFAULT_LEFT_CAMPAIGNS : DEFAULT_RIGHT_CAMPAIGNS
  );

  // Stagger intervals slightly within 5-8s so cards rotate organically without layout shift
  const slotIntervals = side === "left" ? [5000, 5800, 6600, 7400] : [5400, 6200, 7000, 7800];

  useEffect(() => {
    fetchActiveAds(side)
      .then((ads) => {
        if (Array.isArray(ads) && ads.length > 0) {
          const formatted = ads.map((ad) => ({
            id: ad.id,
            name: ad.title,
            tagline: ad.category || "Sponsored",
            desc: ad.description,
            cta: ad.cta_text || "Explore Platform",
            targetUrl: ad.target_url,
            logoUrl: ad.logo_url,
            colorKey: ad.color_key || (side === "left" ? "blue" : "purple"),
            bg: side === "left" ? "rgba(37,99,235,0.06)" : "rgba(124,58,237,0.06)",
            border: side === "left" ? "rgba(37,99,235,0.18)" : "rgba(124,58,237,0.18)",
            iconBg: side === "left" ? "rgba(37,99,235,0.12)" : "rgba(124,58,237,0.12)",
            iconColor: side === "left" ? "#2563EB" : "#7C3AED",
            tagColor: side === "left" ? "#2563EB" : "#7C3AED",
            ctaColor: side === "left" ? "#2563EB" : "#7C3AED",
          }));

          setLiveSlots((prev) => {
            const updated = prev.map((slot) => [...slot]);

            formatted.forEach((ad) => {
              const id = (ad.id || "").toLowerCase();
              let targetSlot = -1;
              if (side === "left") {
                if (id.includes("api") || id.includes("altinn") || id.includes("data")) targetSlot = 0;
                else if (id.includes("visma") || id.includes("tripletex") || id.includes("erp")) targetSlot = 1;
                else if (id.includes("vault") || id.includes("fiken") || id.includes("archive") || id.includes("sme")) targetSlot = 2;
                else if (id.includes("vipps") || id.includes("payment") || id.includes("two") || id.includes("dnb")) targetSlot = 3;
              } else {
                if (id.includes("proff") || id.includes("market") || id.includes("growth") || id.includes("hub")) targetSlot = 0;
                else if (id.includes("advokat") || id.includes("aksjebok") || id.includes("legal") || id.includes("cap")) targetSlot = 1;
                else if (id.includes("tax") || id.includes("credit") || id.includes("scandi") || id.includes("risk")) targetSlot = 2;
                else if (id.includes("esg") || id.includes("klima") || id.includes("eco") || id.includes("green")) targetSlot = 3;
              }

              if (targetSlot >= 0 && targetSlot < updated.length) {
                const existingIdx = updated[targetSlot].findIndex((x) => x.id === ad.id || x.name === ad.name);
                if (existingIdx >= 0) {
                  updated[targetSlot][existingIdx] = ad;
                } else {
                  updated[targetSlot] = [ad, ...updated[targetSlot]];
                }
              }
            });

            // Deduplicate across slots so each slot has unique distinct advertisers
            const seen = new Set();
            return updated.map((slotAds) => {
              const unique = slotAds.filter((ad) => {
                const key = (ad.name || "").toLowerCase().trim();
                if (seen.has(key)) return false;
                seen.add(key);
                return true;
              });
              return unique.length > 0 ? unique : slotAds;
            });
          });
        }
      })
      .catch(() => {});
  }, [side]);

  return (
    <aside
      className={`side-ad-column side-ad-${side}`}
      aria-label={`${side === "left" ? "Left" : "Right"} sponsored advertisement panel`}
    >
      <div className={sticky ? "side-ad-sticky" : ""}>
        {/* Section label */}
        <div className="side-ad-section-label">
          <span>ADVERTISEMENT</span>
          <span className="side-ad-live-pill" title="Live sponsored rotation">
            <span className="side-ad-live-dot" />
            <Radio size={8} strokeWidth={2.5} />
            <span>LIVE</span>
          </span>
        </div>

        {/* Rotating ad cards stack (3 rotating slots + 1 available slot) */}
        <div className="side-ad-cards-stack">
          {liveSlots.map((adPool, idx) => (
            <RotatingAdvertisement
              key={`${side}-slot-${idx}`}
              ads={adPool}
              placement={side}
              slotIndex={idx}
              interval={slotIntervals[idx] || interval}
              modalOpen={modalOpen}
              onOpenAdvertise={onOpenAdvertise}
            />
          ))}

          {/* Available Live Sponsored Placement Slot */}
          <AdvertisementSlot
            slotNumber={side === "left" ? 1 : 2}
            totalSlots={10}
            onAdvertise={() => onOpenAdvertise && onOpenAdvertise("create")}
          />

          {/* High-visibility Advertise with us CTA Button */}
          <button
            type="button"
            className="side-ad-advertise-cta"
            onClick={() => onOpenAdvertise && onOpenAdvertise("create")}
            aria-label="Open advertising enquiry"
          >
            <Zap size={11} strokeWidth={2.5} />
            <span>Advertise with us →</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
