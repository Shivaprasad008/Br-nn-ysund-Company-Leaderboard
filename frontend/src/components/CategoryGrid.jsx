import React from "react";
import { formatCurrency } from "../api";
import { Code, Briefcase, Building, Megaphone, Utensils, ShoppingBag, Zap, Layers, ArrowRight } from "lucide-react";

export default function CategoryGrid({ categories, onSelectCategory }) {
  const getCategoryIcon = (iconName) => {
    switch (iconName) {
      case "code": return <Code size={24} color="var(--accent-blue)" />;
      case "briefcase": return <Briefcase size={24} color="var(--accent-purple)" />;
      case "building": return <Building size={24} color="var(--accent-amber)" />;
      case "megaphone": return <Megaphone size={24} color="var(--accent-rose)" />;
      case "utensils": return <Utensils size={24} color="var(--accent-cyan)" />;
      case "shopping-bag": return <ShoppingBag size={24} color="var(--accent-emerald)" />;
      case "zap": return <Zap size={24} color="#f59e0b" />;
      default: return <Layers size={24} color="var(--accent-blue)" />;
    }
  };

  return (
    <div>
      <div style={{ marginBottom: "1.5rem" }}>
        <h3 style={{ fontSize: "1.6rem", fontWeight: 800, color: "var(--text-primary)" }}>
          Explore Norwegian Industry Sectors
        </h3>
        <p style={{ color: "var(--text-secondary)", fontSize: "0.95rem" }}>
          Official NACE code mappings and sector revenue distributions derived from Brønnøysundregistrene.
        </p>
      </div>

      <div className="category-grid">
        {categories.map((cat, index) => {
          const tint = index % 8;
          return (
            <div 
              key={cat.id} 
              className="category-card fade-slide-up"
              data-tint={tint}
              onClick={() => onSelectCategory(cat.id)}
              style={{ animationDelay: `${index * 60}ms` }}
            >
              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: "1rem" }}>
                <div
                  className="category-card-icon-tile"
                  data-tint={tint}
                  style={{ padding: "0.75rem", borderRadius: "var(--radius-md)" }}
                >
                  {getCategoryIcon(cat.icon)}
                </div>
                <span className="org-form-chip">
                  {cat.company_count} Companies
                </span>
              </div>

              <h4 style={{ fontSize: "1.15rem", fontWeight: 700, color: "var(--text-primary)", marginBottom: "0.4rem" }}>
                {cat.name}
              </h4>

              <p style={{ fontSize: "0.82rem", color: "var(--text-muted)", lineHeight: 1.5, minHeight: "2.5rem", marginBottom: "1.2rem" }}>
                {cat.description}
              </p>

              <div style={{ borderTop: "1px solid var(--border-subtle)", paddingTop: "0.85rem", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div className="metric-stack">
                  <div className="metric-stack-label">Combined Sector Revenue</div>
                  <div className="metric-stack-value">
                    {formatCurrency(cat.total_revenue, "NOK")}
                  </div>
                  {cat.top_company_name && (
                    <div className="metric-stack-note" style={{ color: "var(--accent-blue)" }}>
                      Top: {cat.top_company_name}
                    </div>
                  )}
                </div>

                <div style={{ color: "var(--accent-blue)", display: "flex", alignItems: "center" }}>
                  <ArrowRight size={18} />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
