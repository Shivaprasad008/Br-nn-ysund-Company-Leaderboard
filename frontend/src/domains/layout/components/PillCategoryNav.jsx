import React from "react";
import {
  Globe, Flame, Laptop, HardHat, Briefcase, Megaphone,
  ShoppingBag, Building, UtensilsCrossed, Layers, Compass
} from "lucide-react";

/**
 * PillCategoryNav — Second pill-shaped navigation bar inspired by Outbid.lol.
 * Rounded, light-background horizontal bar with outline icons and active pill states.
 */
export const CATEGORY_NAV_ITEMS = [
  { id: "all", label: "All Companies", icon: Globe, isSpecial: true },
  { id: "energy-resources", label: "Energy & Industrial", icon: Flame, matchCat: ["energy-resources", "industry-manufacturing"] },
  { id: "tech-software", label: "Software & IT", icon: Laptop, matchCat: ["tech-software"] },
  { id: "construction", label: "Construction", icon: HardHat, matchCat: ["construction"] },
  { id: "consulting-services", label: "Consulting", icon: Briefcase, matchCat: ["consulting-services"] },
  { id: "marketing-agencies", label: "Marketing & Agencies", icon: Megaphone, matchCat: ["consulting-services", "marketing-agencies"] },
  { id: "retail-consumer", label: "Retail & E-commerce", icon: ShoppingBag, matchCat: ["retail-consumer"] },
  { id: "real-estate", label: "Real Estate", icon: Building, matchCat: ["real-estate"] },
  { id: "hospitality", label: "Restaurants & Hospitality", icon: UtensilsCrossed, matchCat: ["retail-consumer", "hospitality"] },
  { id: "other", label: "Other Sectors", icon: Layers, matchCat: ["banking-finance", "healthcare", "seafood-aquaculture", "maritime-shipping"] },
  { id: "map", label: "Explore Map", icon: Compass, isView: true },
];

export default function PillCategoryNav({
  activeCategory = "all",
  onSelectCategory,
  activeView = "leaderboard",
  onSelectView,
}) {
  const handleItemClick = (item) => {
    if (item.isView) {
      if (onSelectView) onSelectView(item.id);
      return;
    }
    if (item.id === "all") {
      if (onSelectCategory) onSelectCategory("all");
      return;
    }
    // Set category
    if (onSelectCategory) {
      const catTarget = item.matchCat?.[0] || item.id;
      onSelectCategory(catTarget);
    }
  };

  return (
    <nav className="outbid-pill-nav-wrapper" aria-label="Sector and category navigation">
      <div className="outbid-pill-nav-bar">
        {CATEGORY_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          let isActive = false;
          if (item.isView) {
            isActive = activeView === item.id;
          } else if (item.id === "all") {
            isActive = (activeView === "companies" || activeView === "leaderboard") && (activeCategory === "all" || !activeCategory);
          } else {
            isActive = (activeView === "companies" || activeView === "leaderboard") && (
              activeCategory === item.id || (item.matchCat && item.matchCat.includes(activeCategory))
            );
          }

          return (
            <button
              key={item.id}
              type="button"
              className={`outbid-pill-nav-item ${isActive ? "active" : ""}`}
              onClick={() => handleItemClick(item)}
              title={`Filter by ${item.label}`}
            >
              <Icon size={14} className="outbid-pill-icon" strokeWidth={1.8} aria-hidden="true" />
              <span className="outbid-pill-label">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
