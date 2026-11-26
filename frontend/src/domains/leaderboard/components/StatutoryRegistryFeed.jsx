import React from "react";
import { Activity, ShieldCheck, CheckCircle2, ArrowUpRight, Calendar, Building2, ExternalLink } from "lucide-react";
import { formatCurrency } from "@/api";

export default function StatutoryRegistryFeed({ items = [], onSelectCompany }) {
  if (!items || items.length === 0) return null;

  // Take a diverse sample of verified companies
  const feedItems = items.slice(0, 6);

  return (
    <section className="statutory-feed-section" aria-label="Official Statutory Registry Activity">
      <div className="statutory-feed-header">
        <div className="statutory-feed-title-block">
          <div className="statutory-feed-badge">
            <span className="live-pulse" />
            <Activity size={12} className="text-accent-emerald" />
            <span>REGISTRY AUDIT FEED</span>
          </div>
          <h3 className="statutory-feed-heading">
            What's happening in Norwegian Enterprise Filings?
          </h3>
          <p className="statutory-feed-desc">
            Direct feed of verified statutory accounting statements submitted to Brønnøysundregistrene (Regnskapsregisteret).
          </p>
        </div>
      </div>

      <div className="statutory-feed-grid">
        {feedItems.map((company, idx) => {
          const initials = company.name?.slice(0, 2).toUpperCase() || "NO";
          return (
            <div
              key={`feed-${company.org_number}-${idx}`}
              className="statutory-feed-card"
              onClick={() => onSelectCompany(company.org_number)}
              tabIndex={0}
              role="button"
              aria-label={`View audit record for ${company.name}`}
            >
              <div className="statutory-feed-card-top">
                <div className="statutory-feed-avatar">{initials}</div>
                <div className="statutory-feed-meta">
                  <div className="statutory-feed-name" title={company.name}>
                    {company.name}
                  </div>
                  <div className="statutory-feed-org font-mono">
                    Org. {company.org_number} · {company.city || "Norway"}
                  </div>
                </div>
                <span className="statutory-feed-verified">
                  <CheckCircle2 size={13} className="text-accent-emerald" />
                </span>
              </div>

              <div className="statutory-feed-body">
                <p className="statutory-feed-text">
                  Annual accounts submitted pursuant to Regnskapsloven (NGAAP).
                  Verified operating revenue of <strong>{formatCurrency(company.revenue, company.currency)}</strong> on record for FY {company.financial_year || "2025"}.
                </p>
              </div>

              <div className="statutory-feed-footer">
                <span className="statutory-feed-tag font-mono">
                  BRREG-NGAAP-VERIFIED
                </span>
                <span className="statutory-feed-inspect">
                  Inspect Record <ArrowUpRight size={11} />
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
