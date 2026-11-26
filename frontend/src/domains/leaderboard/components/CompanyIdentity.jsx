import React, { useMemo, useState, useCallback } from "react";
import { Copy, Check } from "lucide-react";

// Deterministic 8-color enterprise palette mapped via organization number
export const COMPANY_PALETTE = [
  { name: "Blue",   hex: "#2563EB", bgSubtle: "#EFF6FF", border: "#BFDBFE", text: "#1D4ED8" },
  { name: "Purple", hex: "#7C3AED", bgSubtle: "#F5F3FF", border: "#DDD6FE", text: "#6D28D9" },
  { name: "Green",  hex: "#059669", bgSubtle: "#ECFDF5", border: "#A7F3D0", text: "#047857" },
  { name: "Orange", hex: "#EA580C", bgSubtle: "#FFF7ED", border: "#FED7AA", text: "#C2410C" },
  { name: "Pink",   hex: "#DB2777", bgSubtle: "#FDF2F8", border: "#FBCFE8", text: "#BE185D" },
  { name: "Teal",   hex: "#0D9488", bgSubtle: "#F0FDFA", border: "#99F6E4", text: "#0F766E" },
  { name: "Indigo", hex: "#4F46E5", bgSubtle: "#EEF2FF", border: "#C7D2FE", text: "#4338CA" },
  { name: "Cyan",   hex: "#0891B2", bgSubtle: "#ECFEFF", border: "#A5F3FC", text: "#0E7490" },
];

export function getCompanyIdentity(orgNumber) {
  if (!orgNumber) return COMPANY_PALETTE[0];
  const digits = String(orgNumber).replace(/\D/g, "");
  let hash = 0;
  for (let i = 0; i < digits.length; i++) {
    hash = (hash * 31 + digits.charCodeAt(i)) >>> 0;
  }
  return COMPANY_PALETTE[hash % COMPANY_PALETTE.length];
}

export default function CompanyIdentity({ name, orgNumber, orgFormCode = "AS" }) {
  const [copied, setCopied] = useState(false);

  const identity = useMemo(() => getCompanyIdentity(orgNumber), [orgNumber]);

  const initials = useMemo(() => {
    if (!name) return "?";
    return name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  }, [name]);

  const handleCopy = useCallback((e) => {
    e.stopPropagation();
    if (!orgNumber) return;
    navigator.clipboard.writeText(orgNumber);
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  }, [orgNumber]);

  return (
    <div className="intel-col-company">
      <div
        className="intel-avatar-box"
        style={{
          backgroundColor: identity.hex,
          borderColor: identity.border,
        }}
        title={name}
        aria-hidden="true"
      >
        <span className="intel-avatar-initials">{initials}</span>
      </div>

      <div className="intel-company-details">
        <div className="intel-company-name" title={name}>
          {name}
        </div>
        <div className="intel-company-meta">
          <span className="intel-org-code">{orgNumber}</span>
          <button
            type="button"
            className="intel-copy-btn"
            onClick={handleCopy}
            title="Copy organization number"
            aria-label="Copy organization number"
          >
            {copied ? <Check size={10} color="#16A34A" /> : <Copy size={10} />}
          </button>
          <span className="intel-meta-sep">·</span>
          <span className="intel-form-badge">{orgFormCode || "AS"}</span>
        </div>
      </div>
    </div>
  );
}
