import React, { useState } from "react";
import {
  Database, Shield, TrendingUp, Globe, Cpu, Lock,
  BarChart3, Building2, Zap, ShieldCheck, Sparkles, FileText
} from "lucide-react";
import AdvertiseModal from "./AdvertiseModal";

/**
 * MobileAdStrip
 * Horizontal scrollable carousel of sponsored tiles for mobile viewports.
 * Visible only below 900px via CSS (.mobile-ad-strip).
 * Each tile is compact and clearly labelled SPONSORED.
 */

const MOBILE_ADS = [
  {
    id: "m-nordic-api", icon: Database, name: "Nordic Data API",
    tagline: "BRREG Webhooks", desc: "Live corporate filings into Visma, SAP, Salesforce.",
    color: "#2563EB", bg: "rgba(37,99,235,0.08)",
  },
  {
    id: "m-fintrack", icon: TrendingUp, name: "FinTrack.no",
    tagline: "Revenue Analytics", desc: "Benchmark company growth against Norwegian peers.",
    color: "#059669", bg: "rgba(5,150,105,0.08)",
  },
  {
    id: "m-visma", icon: Shield, name: "Visma Connect",
    tagline: "Accounting Suite", desc: "Automate Norwegian GAAP with real-time BRREG feeds.",
    color: "#7C3AED", bg: "rgba(124,58,237,0.08)",
  },
  {
    id: "m-kredittwatch", icon: ShieldCheck, name: "KredittWatch",
    tagline: "Portfolio Monitor", desc: "Continuous solvency alerts and credit grade shifts.",
    color: "#0891B2", bg: "rgba(8,145,178,0.08)",
  },
  {
    id: "m-complianceos", icon: FileText, name: "ComplianceOS",
    tagline: "Due Diligence", desc: "Instant risk scoring on 900k+ Norwegian enterprises.",
    color: "#DC2626", bg: "rgba(220,38,38,0.08)",
  },
  {
    id: "m-growthmetrics", icon: BarChart3, name: "GrowthMetrics",
    tagline: "Market Intel", desc: "Sector revenue benchmarks & competitive intelligence.",
    color: "#EA580C", bg: "rgba(234,88,12,0.08)",
  },
];

export default function MobileAdStrip() {
  const [advertiseOpen, setAdvertiseOpen] = useState(false);

  return (
    <>
      <div className="mobile-ad-strip" aria-label="Sponsored content">
        <div className="mobile-ad-strip-label">Sponsored</div>
        <div className="mobile-ad-strip-scroll">
          {MOBILE_ADS.map((ad) => {
            const Icon = ad.icon;
            return (
              <div
                key={ad.id}
                className="mobile-ad-tile"
                style={{ borderColor: ad.color + "22" }}
              >
                <div
                  className="mobile-ad-tile-icon"
                  style={{ background: ad.bg, color: ad.color }}
                >
                  <Icon size={15} strokeWidth={2.2} />
                </div>
                <div className="mobile-ad-tile-content">
                  <span className="mobile-ad-tile-label">SPONSORED</span>
                  <span className="mobile-ad-tile-name">{ad.name}</span>
                  <span
                    style={{ fontSize: "0.60rem", fontWeight: 600, color: ad.color, textTransform: "uppercase", letterSpacing: "0.04em" }}
                  >
                    {ad.tagline}
                  </span>
                  <span className="mobile-ad-tile-desc">{ad.desc}</span>
                </div>
              </div>
            );
          })}

          {/* Available slot tile */}
          <div
            className="mobile-ad-tile"
            style={{ borderStyle: "dashed", cursor: "pointer" }}
            onClick={() => setAdvertiseOpen(true)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => { if (e.key === "Enter") setAdvertiseOpen(true); }}
            aria-label="Available advertising slot"
          >
            <div className="mobile-ad-tile-icon" style={{ background: "rgba(37,99,235,0.08)", color: "#2563EB" }}>
              <Zap size={15} strokeWidth={2.2} />
            </div>
            <div className="mobile-ad-tile-content">
              <span className="mobile-ad-tile-label">AVAILABLE</span>
              <span className="mobile-ad-tile-name" style={{ color: "#2563EB" }}>Advertise Here</span>
              <span className="mobile-ad-tile-desc">Your brand, Norway''s business audience.</span>
            </div>
          </div>
        </div>
      </div>

      <AdvertiseModal isOpen={advertiseOpen} onClose={() => setAdvertiseOpen(false)} />
    </>
  );
}
