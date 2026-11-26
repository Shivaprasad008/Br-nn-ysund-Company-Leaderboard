import React, { useState } from "react";
import { Info, ChevronDown, ChevronUp, ExternalLink } from "lucide-react";

export const NORWAY_NEWS_ITEMS = [
  {
    id: 1,
    title: "Equinor legal entity revenue reaches 737.3B NOK",
    time: "2h ago",
    readers: "410 analysts",
    category: "Energy & Industrial",
  },
  {
    id: 2,
    title: "Norges Bank USD period-average rate normalized at 10.85",
    time: "4h ago",
    readers: "260 analysts",
    category: "Currency & FX",
  },
  {
    id: 3,
    title: "Regnskapsregisteret logs 1,460 statutory filings today",
    time: "5h ago",
    readers: "580 analysts",
    category: "Statutory Filings",
  },
  {
    id: 4,
    title: "Aker BP confirms FY2025 revenue of $10.94B USD",
    time: "1d ago",
    readers: "190 analysts",
    category: "Petroleum Sector",
  },
  {
    id: 5,
    title: "DNB Bank banking income separated under Finanstilsynet rules",
    time: "1d ago",
    readers: "310 analysts",
    category: "Banking & Finance",
  },
  {
    id: 6,
    title: "NGAAP compliance mandated for commercial enterprise filings",
    time: "2d ago",
    readers: "440 analysts",
    category: "Statutory Law",
  },
];

export default function NorwayNewsCard({ onSelectStory }) {
  const [expanded, setExpanded] = useState(false);

  const displayedStories = expanded ? NORWAY_NEWS_ITEMS : NORWAY_NEWS_ITEMS.slice(0, 5);

  return (
    <div className="linkedin-card linkedin-news-card">
      {/* Header */}
      <div className="linkedin-news-header">
        <span className="linkedin-news-title">Norway Intelligence News</span>
        <Info size={13} className="text-muted" title="Curated official corporate intelligence updates" />
      </div>

      <div className="linkedin-news-subtitle">Top statutory developments</div>

      {/* News List */}
      <ul className="linkedin-news-list">
        {displayedStories.map((item) => (
          <li key={item.id} className="linkedin-news-item">
            <span className="news-bullet">●</span>
            <div className="news-content">
              <span className="news-headline" title={item.title}>
                {item.title}
              </span>
              <div className="news-meta">
                <span>{item.time}</span>
                <span className="sep">·</span>
                <span>{item.readers}</span>
              </div>
            </div>
          </li>
        ))}
      </ul>

      {/* Toggle Expand Button */}
      <button
        type="button"
        className="linkedin-news-toggle-btn"
        onClick={() => setExpanded((v) => !v)}
      >
        <span>{expanded ? "Show less" : "Show more news"}</span>
        {expanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
      </button>
    </div>
  );
}
