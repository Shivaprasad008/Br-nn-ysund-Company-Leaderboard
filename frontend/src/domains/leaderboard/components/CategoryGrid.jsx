import React from "react";
import { formatCurrency } from "@/api";
import {
  Code, Briefcase, Building, Megaphone, Utensils,
  ShoppingBag, Zap, Layers, ArrowRight, ChevronRight
} from "lucide-react";

export default function CategoryGrid({ categories, onSelectCategory, showHeader = true }) {
  const getCategoryIcon = (iconName) => {
    switch (iconName) {
      case "code": return <Code size={15} color="var(--accent-blue)" />;
      case "briefcase": return <Briefcase size={15} color="var(--accent-purple)" />;
      case "building": return <Building size={15} color="var(--accent-amber)" />;
      case "megaphone": return <Megaphone size={15} color="var(--accent-rose)" />;
      case "utensils": return <Utensils size={15} color="var(--accent-cyan)" />;
      case "shopping-bag": return <ShoppingBag size={15} color="var(--accent-emerald)" />;
      case "zap": return <Zap size={15} color="#D97706" />;
      default: return <Layers size={15} color="var(--accent-blue)" />;
    }
  };

  return (
    <div className="compact-sectors-wrapper">
      {/* Compressed Section Title (shown on standalone Sectors view) */}
      {showHeader && (
        <div className="compact-sectors-header">
          <h3 className="compact-sectors-title">
            Explore Norwegian Industry Sectors
          </h3>
          <p className="compact-sectors-subtitle">
            Official NACE code mappings and sector revenue distributions derived from Brønnøysundregistrene.
          </p>
        </div>
      )}

      {/* Compressed 3-column dense grid */}
      <div className="compact-category-grid">
        {categories.map((cat, index) => {
          const tint = index % 8;
          return (
            <div
              key={cat.id}
              className="compact-category-card"
              data-tint={tint}
              onClick={() => onSelectCategory(cat.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelectCategory(cat.id);
                }
              }}
              title={`View ${cat.name} leaderboard`}
            >
              {/* Top Row: Icon + Title + Count Pill */}
              <div className="compact-card-top">
                <div className="compact-card-title-group">
                  <div className="compact-icon-tile" data-tint={tint}>
                    {getCategoryIcon(cat.icon)}
                  </div>
                  <h4 className="compact-card-name" title={cat.name}>
                    {cat.name}
                  </h4>
                </div>
                <span className="compact-count-pill font-mono">
                  {cat.company_count} co.
                </span>
              </div>

              {/* Compressed Description (1-2 lines) */}
              <p className="compact-card-desc" title={cat.description}>
                {cat.description}
              </p>

              {/* Bottom Row: Combined Revenue & Top Entity */}
              <div className="compact-card-footer">
                <div className="compact-footer-metrics">
                  <div className="compact-revenue-line">
                    <span className="compact-rev-label">Revenue:</span>
                    <strong className="compact-rev-val font-mono">
                      {formatCurrency(cat.total_revenue, "NOK")}
                    </strong>
                  </div>
                  {cat.top_company_name && (
                    <div className="compact-top-co" title={`Top: ${cat.top_company_name}`}>
                      Top: {cat.top_company_name}
                    </div>
                  )}
                </div>

                <div className="compact-card-arrow" aria-hidden="true">
                  <ChevronRight size={14} />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

