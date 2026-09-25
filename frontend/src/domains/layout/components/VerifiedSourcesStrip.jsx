import React from "react";
import { ShieldCheck, ExternalLink, ArrowRight, Database, FileCheck, Layers, Landmark, Building2 } from "lucide-react";

/**
 * VerifiedSourcesStrip — Trust badge ticker inspired by the reference video.
 * Features a horizontally scrolling / flex row of small pill badges,
 * each with an icon, official agency/dataset label, and compact [See ↗] link,
 * followed by a centered "See All Sources & Auditing Methodology →" button.
 */
const VERIFIED_SOURCES = [
  {
    id: "enhetsregisteret",
    name: "Enhetsregisteret",
    description: "Central Coordinating Register for Legal Entities",
    url: "https://www.brreg.no/om-oss/registrene-vare/om-enhetsregisteret/",
    icon: <Landmark size={12} color="var(--accent-blue)" />,
  },
  {
    id: "regnskapsregisteret",
    name: "Regnskapsregisteret",
    description: "Certified Annual Statutory Accounts",
    url: "https://www.brreg.no/om-oss/registrene-vare/om-regnskapsregisteret/",
    icon: <FileCheck size={12} color="var(--accent-emerald)" />,
  },
  {
    id: "foretaksregisteret",
    name: "Foretaksregisteret",
    description: "Register of Business Enterprises",
    url: "https://www.brreg.no/om-oss/registrene-vare/om-foretaksregisteret/",
    icon: <Building2 size={12} color="var(--accent-purple)" />,
  },
  {
    id: "ssb-nace",
    name: "SSB SN 2007",
    description: "Statistics Norway Industrial NACE Classification",
    url: "https://www.ssb.no/klass/klassifikasjoner/6",
    icon: <Layers size={12} color="var(--accent-amber)" />,
  },
  {
    id: "data-norge",
    name: "Data.Norge.no",
    description: "Norwegian National Open Data Registry",
    url: "https://data.norge.no/",
    icon: <Database size={12} color="var(--accent-cyan)" />,
  },
];

export default function VerifiedSourcesStrip({ onNavigate }) {
  return (
    <section className="verified-sources-strip" aria-label="Official Verified Data Sources">
      <div className="sources-strip-header">
        <h4 className="sources-strip-title">OFFICIAL DATA SOURCES</h4>
      </div>

      <div className="verified-sources-pills-row">
        {VERIFIED_SOURCES.map((source) => (
          <a
            key={source.id}
            href={source.url}
            target="_blank"
            rel="noopener noreferrer"
            className="verified-source-pill"
            title={`${source.name} — ${source.description}`}
          >
            <span className="pill-dot" />
            <span className="pill-name">{source.name}</span>
            <span className="pill-sub">{source.description.split(" ")[0]}</span>
            <ExternalLink size={10} className="pill-arrow" />
          </a>
        ))}
      </div>

      {onNavigate && (
        <button
          type="button"
          className="verified-methodology-link"
          onClick={() => onNavigate("methodology")}
        >
          <span>View verification methodology →</span>
        </button>
      )}
    </section>
  );
}
