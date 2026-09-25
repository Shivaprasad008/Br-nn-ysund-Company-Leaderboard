
css_part1 = """\
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=JetBrains+Mono:wght@400;500;600;700&display=swap');

:root {
  --font-main: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  --font-mono: 'JetBrains Mono', 'Fira Code', monospace;
  --bg-primary:#F7F8FC; --bg-secondary:#FFFFFF; --bg-tertiary:#F1F4F8;
  --bg-card:#FFFFFF; --bg-card-hover:#F8FAFC;
  --border-subtle:#E2E8F0; --border-medium:#CBD5E1; --border-highlight:rgba(37,99,235,0.35);
  --text-primary:#111827; --text-secondary:#374151; --text-muted:#64748B; --text-faint:#94A3B8;
  --accent-blue:#2563EB; --accent-blue-deep:#1D4ED8; --accent-cyan:#0891B2;
  --accent-emerald:#16A34A; --accent-amber:#D97706; --accent-rose:#DC2626;
  --accent-purple:#7C3AED; --accent-violet:#6D28D9;
  --gold:#B45309; --silver:#6B7280; --bronze:#92400E;
  --rank-1-bg:#FEF3C7; --rank-1-color:#92400E; --rank-1-border:#FDE68A;
  --rank-2-bg:#F3F4F6; --rank-2-color:#374151; --rank-2-border:#E5E7EB;
  --rank-3-bg:#FFF7ED; --rank-3-color:#C2410C; --rank-3-border:#FED7AA;
  --podium-gold-bg:linear-gradient(135deg,#FFFBEB 0%,#FEF3C7 100%); --podium-gold-border:#F59E0B;
  --podium-silver-bg:linear-gradient(135deg,#F9FAFB 0%,#F3F4F6 100%); --podium-silver-border:#9CA3AF;
  --podium-bronze-bg:linear-gradient(135deg,#FFFBF5 0%,#FEF9F0 100%); --podium-bronze-border:#D97706;
  --podium-medal-gold:#F59E0B; --podium-medal-silver:#6B7280; --podium-medal-bronze:#D97706;
  --podium-revenue-gold:#92400E; --podium-revenue-silver:#1F2937; --podium-revenue-bronze:#78350F;
  --sector-tint-0:#F0FDF4;--sector-tint-0-border:#BBF7D0;--sector-tint-0-icon:rgba(22,163,74,0.12);
  --sector-tint-1:#EFF6FF;--sector-tint-1-border:#BFDBFE;--sector-tint-1-icon:rgba(37,99,235,0.10);
  --sector-tint-2:#FEFCE8;--sector-tint-2-border:#FEF08A;--sector-tint-2-icon:rgba(234,179,8,0.12);
  --sector-tint-3:#FDF2F8;--sector-tint-3-border:#FBCFE8;--sector-tint-3-icon:rgba(219,39,119,0.10);
  --sector-tint-4:#F5F3FF;--sector-tint-4-border:#DDD6FE;--sector-tint-4-icon:rgba(124,58,237,0.10);
  --sector-tint-5:#ECFDF5;--sector-tint-5-border:#A7F3D0;--sector-tint-5-icon:rgba(5,150,105,0.10);
  --sector-tint-6:#FFF7ED;--sector-tint-6-border:#FED7AA;--sector-tint-6-icon:rgba(234,88,12,0.10);
  --sector-tint-7:#F0F9FF;--sector-tint-7-border:#BAE6FD;--sector-tint-7-icon:rgba(14,165,233,0.10);
  --analytics-panel-bg:var(--bg-card); --analytics-chart-fill:rgba(37,99,235,0.08); --analytics-chart-stroke:#2563EB;
  --radius-xs:4px;--radius-sm:6px;--radius-md:10px;--radius-lg:16px;--radius-xl:24px;--radius-full:9999px;
  --transition-fast:0.15s ease;--transition-main:0.25s cubic-bezier(0.16,1,0.3,1);--transition-spring:0.4s cubic-bezier(0.34,1.56,0.64,1);
  --shadow-sm:0 1px 3px rgba(0,0,0,0.07),0 1px 2px rgba(0,0,0,0.05);
  --shadow-md:0 4px 12px rgba(0,0,0,0.07),0 2px 4px rgba(0,0,0,0.04);
  --shadow-lg:0 10px 30px rgba(0,0,0,0.09),0 4px 10px rgba(0,0,0,0.05);
  --shadow-xl:0 20px 50px rgba(0,0,0,0.11),0 8px 20px rgba(0,0,0,0.06);
  --navbar-bg:rgba(255,255,255,0.92);--navbar-border:#E2E8F0;
  --nav-link-color:#374151;--nav-link-hover-bg:#F1F5F9;--nav-link-active-color:#2563EB;--nav-link-active-bg:#EFF6FF;
  --brand-title-color:#111827;--search-bg:#F8FAFC;--search-border:#CBD5E1;
  --search-dropdown-bg:#FFFFFF;--search-result-hover:#EFF6FF;
  --table-header-bg:#F8FAFC;--table-row-hover:#F1F5F9;--table-border:#E2E8F0;
  --ticker-up:#15803D;--ticker-down:#B91C1C;
  --ai-panel-bg:#FFFFFF;--ai-panel-border:rgba(124,58,237,0.2);
  --ai-bubble-user-bg:#2563EB;--ai-bubble-ai-bg:#F8FAFC;--ai-bubble-border:#E2E8F0;
  --status-valid-bg:#DCFCE7;--status-valid-color:#15803D;--status-valid-border:#BBF7D0;
  --status-verified-bg:#DBEAFE;--status-verified-color:#1D4ED8;--status-verified-border:#BFDBFE;
  --status-uncertain-bg:#FEF9C3;--status-uncertain-color:#92400E;--status-uncertain-border:#FDE68A;
  --status-error-bg:#FEE2E2;--status-error-color:#991B1B;--status-error-border:#FECACA;
  --status-missing-bg:#F3F4F6;--status-missing-color:#6B7280;--status-missing-border:#E5E7EB;
}
body.theme-dark{
  --bg-primary:#0F1117;--bg-secondary:#161B24;--bg-tertiary:#1C2332;--bg-card:#161B24;--bg-card-hover:#1E2535;
  --border-subtle:rgba(255,255,255,0.08);--border-medium:rgba(255,255,255,0.13);--border-highlight:rgba(99,149,255,0.45);
  --text-primary:#F1F5F9;--text-secondary:#CBD5E1;--text-muted:#94A3B8;--text-faint:#64748B;
  --accent-blue:#3B82F6;--accent-blue-deep:#2563EB;--accent-cyan:#06B6D4;--accent-emerald:#22C55E;
  --accent-amber:#F59E0B;--accent-rose:#F87171;--accent-purple:#A78BFA;
  --rank-1-bg:rgba(251,191,36,0.15);--rank-1-color:#FBBF24;--rank-1-border:rgba(251,191,36,0.3);
  --rank-2-bg:rgba(156,163,175,0.12);--rank-2-color:#D1D5DB;--rank-2-border:rgba(156,163,175,0.25);
  --rank-3-bg:rgba(217,119,6,0.12);--rank-3-color:#FCD34D;--rank-3-border:rgba(217,119,6,0.25);
  --podium-gold-bg:linear-gradient(135deg,rgba(251,191,36,0.12) 0%,rgba(245,158,11,0.07) 100%);--podium-gold-border:rgba(251,191,36,0.4);
  --podium-silver-bg:linear-gradient(135deg,rgba(156,163,175,0.1) 0%,rgba(107,114,128,0.07) 100%);--podium-silver-border:rgba(156,163,175,0.3);
  --podium-bronze-bg:linear-gradient(135deg,rgba(217,119,6,0.1) 0%,rgba(180,83,9,0.07) 100%);--podium-bronze-border:rgba(217,119,6,0.3);
  --podium-medal-gold:#FBBF24;--podium-medal-silver:#9CA3AF;--podium-medal-bronze:#F59E0B;
  --podium-revenue-gold:#FDE68A;--podium-revenue-silver:#E5E7EB;--podium-revenue-bronze:#FCD34D;
  --sector-tint-0:#0D2018;--sector-tint-0-border:rgba(22,163,74,0.25);--sector-tint-0-icon:rgba(22,163,74,0.15);
  --sector-tint-1:#0C1A2E;--sector-tint-1-border:rgba(37,99,235,0.25);--sector-tint-1-icon:rgba(37,99,235,0.15);
  --sector-tint-2:#1C1A08;--sector-tint-2-border:rgba(234,179,8,0.2);--sector-tint-2-icon:rgba(234,179,8,0.15);
  --sector-tint-3:#200D1A;--sector-tint-3-border:rgba(219,39,119,0.2);--sector-tint-3-icon:rgba(219,39,119,0.12);
  --sector-tint-4:#190E2D;--sector-tint-4-border:rgba(124,58,237,0.25);--sector-tint-4-icon:rgba(124,58,237,0.15);
  --sector-tint-5:#0A1F18;--sector-tint-5-border:rgba(5,150,105,0.25);--sector-tint-5-icon:rgba(5,150,105,0.15);
  --sector-tint-6:#1A1008;--sector-tint-6-border:rgba(234,88,12,0.2);--sector-tint-6-icon:rgba(234,88,12,0.13);
  --sector-tint-7:#0C1A22;--sector-tint-7-border:rgba(14,165,233,0.22);--sector-tint-7-icon:rgba(14,165,233,0.15);
  --analytics-chart-fill:rgba(59,130,246,0.12);--analytics-chart-stroke:#3B82F6;
  --navbar-bg:rgba(15,17,23,0.95);--navbar-border:rgba(255,255,255,0.08);
  --nav-link-color:#CBD5E1;--nav-link-hover-bg:rgba(255,255,255,0.05);
  --nav-link-active-color:#3B82F6;--nav-link-active-bg:rgba(59,130,246,0.12);
  --brand-title-color:#F1F5F9;--search-bg:rgba(255,255,255,0.05);--search-border:rgba(255,255,255,0.1);
  --search-dropdown-bg:#1C2332;--search-result-hover:rgba(59,130,246,0.1);
  --table-header-bg:rgba(255,255,255,0.04);--table-row-hover:rgba(255,255,255,0.04);--table-border:rgba(255,255,255,0.07);
  --ai-panel-bg:#161B24;--ai-panel-border:rgba(167,139,250,0.2);
  --ai-bubble-user-bg:#2563EB;--ai-bubble-ai-bg:rgba(255,255,255,0.04);--ai-bubble-border:rgba(255,255,255,0.08);
  --status-valid-bg:rgba(22,163,74,0.15);--status-valid-color:#4ADE80;--status-valid-border:rgba(22,163,74,0.3);
  --status-verified-bg:rgba(37,99,235,0.15);--status-verified-color:#60A5FA;--status-verified-border:rgba(37,99,235,0.3);
  --status-uncertain-bg:rgba(217,119,6,0.15);--status-uncertain-color:#FCD34D;--status-uncertain-border:rgba(217,119,6,0.3);
  --status-error-bg:rgba(220,38,38,0.15);--status-error-color:#FCA5A5;--status-error-border:rgba(220,38,38,0.3);
  --status-missing-bg:rgba(100,116,139,0.15);--status-missing-color:#94A3B8;--status-missing-border:rgba(100,116,139,0.3);
  --shadow-sm:0 1px 3px rgba(0,0,0,0.3),0 1px 2px rgba(0,0,0,0.2);
  --shadow-md:0 4px 12px rgba(0,0,0,0.35),0 2px 4px rgba(0,0,0,0.2);
  --shadow-lg:0 10px 30px rgba(0,0,0,0.45),0 4px 10px rgba(0,0,0,0.25);
  --shadow-xl:0 20px 50px rgba(0,0,0,0.55),0 8px 20px rgba(0,0,0,0.3);
}
"""

css_part2 = """\
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0;}
html{font-size:16px;scroll-behavior:smooth;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;}
body{font-family:var(--font-main);background:var(--bg-primary);color:var(--text-primary);line-height:1.5;min-height:100vh;transition:background .3s,color .3s;}
img,svg{display:block;max-width:100%;}
button{font-family:var(--font-main);cursor:pointer;}
input,select,textarea{font-family:var(--font-main);}
a{color:var(--accent-blue);text-decoration:none;}
a:hover{text-decoration:underline;}
code{font-family:var(--font-mono);}

.app-wrapper{display:flex;flex-direction:column;min-height:100vh;}
.main-content{flex:1;max-width:1280px;margin:0 auto;padding:1.5rem 1.5rem 4rem;width:100%;}

.navbar{position:sticky;top:0;z-index:100;background:var(--navbar-bg);border-bottom:1px solid var(--navbar-border);backdrop-filter:blur(16px) saturate(180%);-webkit-backdrop-filter:blur(16px) saturate(180%);box-shadow:0 1px 0 var(--navbar-border),0 2px 8px rgba(0,0,0,0.04);}
.nav-container{max-width:1280px;margin:0 auto;padding:0 1.5rem;display:flex;align-items:center;justify-content:space-between;height:58px;gap:1rem;}
.nav-left{display:flex;align-items:center;gap:1.5rem;flex-shrink:0;}
.brand-section{display:flex;align-items:center;gap:.6rem;cursor:pointer;flex-shrink:0;}
.brand-icon-wrapper{width:34px;height:34px;border-radius:var(--radius-md);background:linear-gradient(135deg,var(--accent-blue) 0%,var(--accent-purple) 100%);display:flex;align-items:center;justify-content:center;color:#fff;flex-shrink:0;box-shadow:0 2px 8px rgba(37,99,235,.35);}
.brand-title{font-size:.95rem;font-weight:800;color:var(--brand-title-color);letter-spacing:-.02em;display:flex;align-items:center;gap:.3rem;}
.brand-flag{font-size:1rem;}
.official-badge{display:inline-flex;align-items:center;gap:.3rem;font-size:.62rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--accent-emerald);background:rgba(22,163,74,.1);border:1px solid rgba(22,163,74,.25);border-radius:var(--radius-full);padding:.18rem .55rem;margin-top:2px;}
.nav-links{display:flex;align-items:center;gap:.15rem;}
.nav-link{display:flex;align-items:center;gap:.35rem;padding:.42rem .75rem;border-radius:var(--radius-md);border:none;background:none;color:var(--nav-link-color);font-size:.83rem;font-weight:500;cursor:pointer;transition:background var(--transition-fast),color var(--transition-fast);white-space:nowrap;text-decoration:none;}
.nav-link:hover{background:var(--nav-link-hover-bg);color:var(--text-primary);}
.nav-link.active{color:var(--nav-link-active-color);background:var(--nav-link-active-bg);font-weight:600;}
.nav-right{display:flex;align-items:center;gap:.75rem;flex-shrink:0;}

.ai-search-container{position:relative;}
.ai-search-wrapper{position:relative;display:flex;align-items:center;background:linear-gradient(135deg,rgba(124,58,237,.07) 0%,rgba(37,99,235,.05) 100%);border:1px solid rgba(124,58,237,.2);border-radius:var(--radius-full);padding:0 .85rem;width:220px;transition:border-color var(--transition-fast),box-shadow var(--transition-fast);}
.ai-search-wrapper:focus-within{border-color:var(--accent-purple);box-shadow:0 0 0 3px rgba(124,58,237,.12);}
.ai-search-icon{color:var(--accent-purple);flex-shrink:0;}
.ai-search-input{flex:1;border:none;background:none;outline:none;font-size:.8rem;color:var(--text-primary);padding:.48rem .5rem;}
.ai-search-input::placeholder{color:var(--text-faint);font-size:.78rem;}
.ai-search-label{position:absolute;right:.65rem;font-size:.6rem;font-weight:700;letter-spacing:.06em;color:var(--accent-purple);background:rgba(124,58,237,.1);border-radius:3px;padding:.1rem .3rem;}

.search-container{position:relative;}
.search-input-wrapper{position:relative;display:flex;align-items:center;background:var(--search-bg);border:1px solid var(--search-border);border-radius:var(--radius-full);padding:0 .85rem;width:220px;transition:border-color var(--transition-fast),box-shadow var(--transition-fast);}
.search-input-wrapper:focus-within{border-color:var(--accent-blue);box-shadow:0 0 0 3px rgba(37,99,235,.12);}
.search-icon{color:var(--text-muted);flex-shrink:0;}
.search-input{flex:1;border:none;background:none;outline:none;font-size:.8rem;color:var(--text-primary);padding:.48rem .5rem;}
.search-input::placeholder{color:var(--text-faint);font-size:.78rem;}
.search-dropdown{position:absolute;top:calc(100% + 6px);left:0;right:0;background:var(--search-dropdown-bg);border:1px solid var(--border-subtle);border-radius:var(--radius-lg);box-shadow:var(--shadow-lg);z-index:200;max-height:380px;overflow-y:auto;animation:dropdown-in .15s ease;}
@keyframes dropdown-in{from{opacity:0;transform:translateY(-6px);}to{opacity:1;transform:translateY(0);}}
.search-result-item{display:flex;align-items:center;justify-content:space-between;padding:.75rem 1rem;cursor:pointer;border-bottom:1px solid var(--border-subtle);transition:background var(--transition-fast);}
.search-result-item:last-child{border-bottom:none;}
.search-result-item:hover{background:var(--search-result-hover);}

.theme-toggle-btn{width:34px;height:34px;border-radius:var(--radius-md);border:1px solid var(--border-subtle);background:var(--bg-secondary);color:var(--text-muted);display:flex;align-items:center;justify-content:center;cursor:pointer;transition:background var(--transition-fast),color var(--transition-fast),border-color var(--transition-fast);}
.theme-toggle-btn:hover{background:var(--nav-link-hover-bg);color:var(--text-primary);border-color:var(--border-medium);}

.stats-ribbon{background:var(--bg-secondary);border-bottom:1px solid var(--border-subtle);overflow-x:auto;}
.stats-container{max-width:1280px;margin:0 auto;padding:0 1.5rem;display:flex;align-items:center;height:36px;}
.stat-item{display:flex;align-items:center;gap:.4rem;padding:0 1.25rem;border-right:1px solid var(--border-subtle);font-size:.77rem;white-space:nowrap;flex-shrink:0;cursor:default;}
.stat-item:first-child{padding-left:0;}
.stat-item:last-child{border-right:none;cursor:pointer;}
.stat-item:last-child:hover{color:var(--accent-blue);}
.stat-label{color:var(--text-muted);font-weight:500;}
.stat-val{color:var(--text-primary);font-weight:700;font-variant-numeric:tabular-nums;}
.stat-badge{color:var(--accent-blue);font-weight:700;font-size:.77rem;background:rgba(37,99,235,.08);border-radius:var(--radius-full);padding:.1rem .5rem;border:1px solid rgba(37,99,235,.15);}

.hero-header{padding:3.5rem 0 2.5rem;max-width:760px;}
.hero-tag{display:inline-flex;align-items:center;gap:.5rem;font-size:.72rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--accent-purple);background:rgba(124,58,237,.07);border:1px solid rgba(124,58,237,.18);border-radius:var(--radius-full);padding:.3rem .85rem;margin-bottom:1.5rem;}
.hero-title{font-size:clamp(2.2rem,5vw,3.5rem);font-weight:900;line-height:1.08;letter-spacing:-.04em;color:var(--text-primary);margin-bottom:1rem;}
.hero-title-gradient{background:linear-gradient(135deg,var(--accent-blue) 0%,var(--accent-purple) 100%);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text;}
.hero-subtitle{font-size:1.1rem;color:var(--text-secondary);line-height:1.65;max-width:580px;margin-bottom:.65rem;}
.hero-support{font-size:.9rem;color:var(--text-muted);line-height:1.6;max-width:540px;margin-bottom:2rem;}
.hero-actions{display:flex;align-items:center;gap:.75rem;flex-wrap:wrap;margin-bottom:2rem;}
.hero-search-hint{display:flex;align-items:center;gap:.75rem;background:var(--bg-secondary);border:1px solid var(--border-subtle);border-radius:var(--radius-lg);padding:.85rem 1.1rem;font-size:.83rem;color:var(--text-secondary);}
.hero-search-hint-icon{width:32px;height:32px;border-radius:var(--radius-md);background:rgba(37,99,235,.08);display:flex;align-items:center;justify-content:center;color:var(--accent-blue);flex-shrink:0;}
.hero-search-hint strong{color:var(--text-primary);font-weight:700;display:block;margin-bottom:2px;}
.hero-search-hint span{color:var(--text-muted);font-size:.8rem;}
.hero-stats-row{display:flex;align-items:center;background:var(--bg-secondary);border:1px solid var(--border-subtle);border-radius:var(--radius-xl);margin-bottom:2rem;overflow:hidden;box-shadow:var(--shadow-sm);}
.hero-stat{flex:1;padding:1.1rem 1.5rem;border-right:1px solid var(--border-subtle);min-width:0;}
.hero-stat:last-child{border-right:none;}
.hero-stat-label{font-size:.72rem;font-weight:600;text-transform:uppercase;letter-spacing:.07em;color:var(--text-muted);margin-bottom:.3rem;}
.hero-stat-value{font-size:1.5rem;font-weight:800;color:var(--text-primary);font-variant-numeric:tabular-nums;letter-spacing:-.03em;}
.hero-stat-sub{font-size:.72rem;color:var(--text-muted);margin-top:2px;}

.ticker-section{background:var(--bg-secondary);border:1px solid var(--border-subtle);border-radius:var(--radius-lg);overflow:hidden;margin-bottom:1.75rem;box-shadow:var(--shadow-sm);}
.ticker-header{display:flex;align-items:center;justify-content:space-between;padding:.7rem 1.25rem;border-bottom:1px solid var(--border-subtle);background:var(--bg-tertiary);}
.ticker-title{display:flex;align-items:center;gap:.5rem;font-size:.72rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--text-secondary);}
.ticker-scroll{display:flex;overflow-x:auto;scrollbar-width:none;}
.ticker-scroll::-webkit-scrollbar{display:none;}
.ticker-track{display:flex;animation:ticker-move 40s linear infinite;white-space:nowrap;}
@keyframes ticker-move{0%{transform:translateX(0);}100%{transform:translateX(-50%);}}
.ticker-track:hover{animation-play-state:paused;}
.ticker-card{display:inline-flex;flex-direction:column;padding:.85rem 1.25rem;border-right:1px solid var(--border-subtle);cursor:pointer;transition:background var(--transition-fast);min-width:200px;flex-shrink:0;}
.ticker-card:hover{background:var(--bg-tertiary);}
.ticker-company{font-size:.8rem;font-weight:700;color:var(--text-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:160px;}
.ticker-rev{font-size:1rem;font-weight:800;color:var(--text-primary);font-family:var(--font-mono);font-variant-numeric:tabular-nums;letter-spacing:-.02em;}
.ticker-rank{font-size:.65rem;font-weight:700;color:var(--text-muted);font-family:var(--font-mono);}
.ticker-growth-up{font-size:.72rem;font-weight:600;color:var(--ticker-up);}
.ticker-growth-down{font-size:.72rem;font-weight:600;color:var(--ticker-down);}

.live-data-panel{background:var(--bg-secondary);border:1px solid var(--border-subtle);border-radius:var(--radius-xl);padding:1.5rem 2rem;margin-bottom:1.5rem;display:flex;flex-wrap:wrap;align-items:center;gap:1.5rem;box-shadow:var(--shadow-sm);}
.live-data-copy{flex:1;min-width:200px;}
.live-data-copy h2{font-size:1.2rem;font-weight:800;color:var(--text-primary);letter-spacing:-.02em;margin-bottom:.3rem;}
.live-data-copy p{font-size:.83rem;color:var(--text-muted);line-height:1.55;}
.live-data-metrics{display:flex;gap:2rem;flex-wrap:wrap;}
.live-metric{display:flex;flex-direction:column;gap:2px;}
.live-metric span{font-size:.72rem;font-weight:600;text-transform:uppercase;letter-spacing:.07em;color:var(--text-muted);}
.live-metric strong{font-size:1.3rem;font-weight:800;color:var(--text-primary);font-variant-numeric:tabular-nums;letter-spacing:-.02em;}
.live-data-note{display:flex;align-items:center;gap:.4rem;font-size:.78rem;color:var(--accent-emerald);margin-left:auto;flex-shrink:0;}
.section-eyebrow{display:flex;align-items:center;gap:.4rem;font-size:.68rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--text-muted);margin-bottom:.5rem;}
.live-pulse{width:7px;height:7px;border-radius:50%;background:var(--accent-emerald);display:inline-block;box-shadow:0 0 0 0 rgba(22,163,74,.4);animation:live-pulse 2s ease-in-out infinite;}
@keyframes live-pulse{0%{box-shadow:0 0 0 0 rgba(22,163,74,.4);}70%{box-shadow:0 0 0 7px rgba(22,163,74,0);}100%{box-shadow:0 0 0 0 rgba(22,163,74,0);}}
.status-dot{width:7px;height:7px;border-radius:50%;background:var(--accent-emerald);display:inline-block;animation:live-pulse 2s ease-in-out infinite;}

.upload-promo{background:linear-gradient(135deg,rgba(37,99,235,.04) 0%,rgba(124,58,237,.04) 100%);border:1px solid rgba(37,99,235,.12);border-radius:var(--radius-xl);padding:1.25rem 1.75rem;display:flex;align-items:center;justify-content:space-between;gap:1rem;flex-wrap:wrap;margin-bottom:1.5rem;}
.upload-promo strong{font-size:.95rem;font-weight:700;color:var(--text-primary);display:block;margin-bottom:.2rem;}
.upload-promo p{font-size:.82rem;color:var(--text-muted);}

.podium-section{display:grid;grid-template-columns:1fr 1.1fr 1fr;gap:1rem;margin-bottom:2rem;align-items:end;}
.podium-card{border-radius:var(--radius-xl);border:1.5px solid;padding:1.5rem 1.25rem;cursor:pointer;transition:transform var(--transition-spring),box-shadow var(--transition-main);position:relative;overflow:hidden;}
.podium-card:hover{transform:translateY(-4px);box-shadow:var(--shadow-lg);}
.podium-gold{background:var(--podium-gold-bg);border-color:var(--podium-gold-border);}
.podium-silver{background:var(--podium-silver-bg);border-color:var(--podium-silver-border);}
.podium-bronze{background:var(--podium-bronze-bg);border-color:var(--podium-bronze-border);}
.podium-crown{position:absolute;top:.75rem;right:.85rem;font-size:1.4rem;line-height:1;filter:drop-shadow(0 2px 4px rgba(0,0,0,.15));}
.podium-medal{width:44px;height:44px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:1rem;font-weight:900;font-family:var(--font-mono);color:#fff;margin-bottom:.85rem;box-shadow:0 2px 8px rgba(0,0,0,.2);}
.podium-medal-gold{background:var(--podium-medal-gold);}
.podium-medal-silver{background:var(--podium-medal-silver);}
.podium-medal-bronze{background:var(--podium-medal-bronze);}
.podium-name{font-size:1rem;font-weight:800;color:var(--text-primary);letter-spacing:-.02em;margin-bottom:.5rem;line-height:1.2;}
.podium-revenue{font-size:1.4rem;font-weight:800;font-variant-numeric:tabular-nums;letter-spacing:-.03em;margin-bottom:.35rem;}
.podium-revenue-gold{color:var(--podium-revenue-gold);}
.podium-revenue-silver{color:var(--podium-revenue-silver);}
.podium-revenue-bronze{color:var(--podium-revenue-bronze);}
.podium-meta{font-size:.78rem;color:var(--text-muted);line-height:1.4;}
@keyframes podium-animate-in{from{opacity:0;transform:translateY(20px);}to{opacity:1;transform:translateY(0);}}
.podium-animate-in{animation:podium-animate-in .5s cubic-bezier(.16,1,.3,1) both;}

.toolbar-section{background:var(--bg-secondary);border:1px solid var(--border-subtle);border-radius:var(--radius-xl);padding:1rem 1.25rem;margin-bottom:1.5rem;box-shadow:var(--shadow-sm);}
.category-pills-row{display:flex;flex-wrap:wrap;gap:.4rem;margin-bottom:.75rem;}
.category-pill{display:inline-flex;align-items:center;gap:.3rem;padding:.38rem .9rem;border-radius:var(--radius-full);border:1px solid var(--border-subtle);background:var(--bg-tertiary);color:var(--text-secondary);font-size:.8rem;font-weight:500;cursor:pointer;transition:all var(--transition-fast);}
.category-pill:hover{border-color:var(--accent-blue);color:var(--accent-blue);background:rgba(37,99,235,.05);}
.category-pill.active{background:var(--accent-blue);border-color:var(--accent-blue);color:#fff;font-weight:700;box-shadow:0 2px 8px rgba(37,99,235,.3);}
.secondary-filters-row{display:flex;align-items:center;justify-content:space-between;gap:.75rem;flex-wrap:wrap;padding-top:.75rem;border-top:1px solid var(--border-subtle);}
.filter-group{display:flex;align-items:center;gap:.4rem;font-size:.8rem;}
.filter-label{color:var(--text-muted);font-weight:500;}
.select-control{border:1px solid var(--border-subtle);background:var(--bg-tertiary);color:var(--text-primary);border-radius:var(--radius-md);padding:.3rem .6rem;font-size:.8rem;font-weight:500;outline:none;cursor:pointer;transition:border-color var(--transition-fast);}
.select-control:focus{border-color:var(--accent-blue);}

.leaderboard-rows{display:flex;flex-direction:column;}
.leaderboard-row{display:flex;align-items:flex-start;gap:1rem;background:var(--bg-secondary);border:1px solid var(--border-subtle);border-top:none;padding:1rem 1.25rem;cursor:pointer;transition:background var(--transition-fast),box-shadow var(--transition-fast);position:relative;}
.leaderboard-row:first-child{border-top:1px solid var(--border-subtle);border-radius:var(--radius-lg) var(--radius-lg) 0 0;}
.leaderboard-row:last-child{border-radius:0 0 var(--radius-lg) var(--radius-lg);}
.leaderboard-row:only-child{border-radius:var(--radius-lg);border-top:1px solid var(--border-subtle);}
.leaderboard-row:hover{background:var(--bg-card-hover);z-index:1;box-shadow:0 0 0 2px var(--border-highlight);border-color:rgba(37,99,235,.18);}
.leaderboard-row.row-rank-1{border-left:3px solid var(--podium-medal-gold);}
.leaderboard-row.row-rank-2{border-left:3px solid var(--podium-medal-silver);}
.leaderboard-row.row-rank-3{border-left:3px solid var(--podium-medal-bronze);}
@keyframes row-reveal{from{opacity:0;transform:translateX(-12px);}to{opacity:1;transform:translateX(0);}}
.row-reveal{animation:row-reveal .35s cubic-bezier(.16,1,.3,1) both;}

.rank-col{display:flex;flex-direction:column;align-items:center;justify-content:flex-start;flex-shrink:0;width:52px;padding-top:2px;}
.rank-badge{display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:50%;font-size:.9rem;font-weight:900;font-family:var(--font-mono);border:2px solid;}
.rank-badge.rank-gold{background:var(--rank-1-bg);color:var(--rank-1-color);border-color:var(--rank-1-border);}
.rank-badge.rank-silver{background:var(--rank-2-bg);color:var(--rank-2-color);border-color:var(--rank-2-border);}
.rank-badge.rank-bronze{background:var(--rank-3-bg);color:var(--rank-3-color);border-color:var(--rank-3-border);}
.rank-badge.rank-default{background:var(--bg-tertiary);color:var(--text-muted);border-color:var(--border-subtle);font-size:.8rem;}
.rank-num{font-size:1.05rem;font-weight:900;font-family:var(--font-mono);font-variant-numeric:tabular-nums;color:var(--text-muted);line-height:1;}
.rank-move-up{font-size:.62rem;font-weight:700;color:var(--accent-emerald);margin-top:3px;}
.rank-move-down{font-size:.62rem;font-weight:700;color:var(--accent-rose);margin-top:3px;}

.company-col{flex:1;min-width:0;}
.company-col-top{display:flex;align-items:center;gap:.5rem;flex-wrap:wrap;margin-bottom:.25rem;}
.company-initial{width:36px;height:36px;border-radius:var(--radius-md);background:linear-gradient(135deg,var(--accent-blue) 0%,var(--accent-purple) 100%);color:#fff;font-size:.8rem;font-weight:800;display:flex;align-items:center;justify-content:center;flex-shrink:0;letter-spacing:-.01em;}
.company-name-row{font-size:.97rem;font-weight:700;color:var(--text-primary);letter-spacing:-.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:320px;}
.org-form-chip{display:inline-flex;align-items:center;font-size:.62rem;font-weight:700;letter-spacing:.05em;color:var(--text-muted);background:var(--bg-tertiary);border:1px solid var(--border-subtle);border-radius:4px;padding:.1rem .35rem;flex-shrink:0;}
.company-meta-sub{display:flex;align-items:center;gap:.4rem;font-size:.75rem;color:var(--text-muted);flex-wrap:wrap;}
.company-meta-sub .sep{color:var(--border-medium);}

.financial-col{display:flex;flex-direction:column;align-items:flex-end;flex-shrink:0;min-width:160px;padding-top:2px;}
.revenue-val{font-size:1.15rem;font-weight:800;color:var(--text-primary);font-family:var(--font-mono);font-variant-numeric:tabular-nums;letter-spacing:-.03em;line-height:1.1;}
.profit-val{font-size:.82rem;font-weight:600;font-family:var(--font-mono);font-variant-numeric:tabular-nums;margin-top:2px;}
.profit-val.up{color:var(--accent-emerald);}
.profit-val.down{color:var(--accent-rose);}
.year-tag{font-size:.67rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--text-faint);font-family:var(--font-mono);margin-top:4px;}
.revenue-bar-track{height:3px;background:var(--bg-tertiary);border-radius:2px;overflow:hidden;margin-top:6px;width:100%;}
.revenue-bar-fill{height:100%;background:linear-gradient(90deg,var(--accent-blue) 0%,var(--accent-purple) 100%);border-radius:2px;transition:width .6s cubic-bezier(.16,1,.3,1);}

.sparkline-col{width:80px;flex-shrink:0;display:flex;align-items:center;padding-top:6px;}
.actions-col{display:flex;flex-direction:column;align-items:flex-end;gap:.4rem;flex-shrink:0;padding-top:2px;}

.map-row-section{border-top:1px solid var(--border-subtle);background:var(--bg-tertiary);padding:1.25rem;animation:map-expand .3s cubic-bezier(.16,1,.3,1);}
@keyframes map-expand{from{opacity:0;transform:translateY(-8px);}to{opacity:1;transform:translateY(0);}}
.company-map-wrapper{border-radius:var(--radius-lg);overflow:hidden;border:1px solid var(--border-subtle);height:260px;background:var(--bg-secondary);position:relative;}
.company-map-wrapper .map-placeholder{display:flex;align-items:center;justify-content:center;height:100%;color:var(--text-muted);font-size:.85rem;flex-direction:column;gap:.5rem;}
.map-info-row{display:flex;gap:2rem;flex-wrap:wrap;margin-bottom:1rem;font-size:.82rem;}
.map-info-item{display:flex;flex-direction:column;gap:2px;}
.map-info-label{font-size:.68rem;font-weight:600;text-transform:uppercase;letter-spacing:.07em;color:var(--text-muted);}
.map-info-value{font-weight:600;color:var(--text-primary);}

.quality-badge{display:inline-flex;align-items:center;font-size:.65rem;font-weight:700;letter-spacing:.04em;border-radius:var(--radius-full);padding:.18rem .55rem;border:1px solid;text-transform:capitalize;}
.quality-verified,.quality-valid{background:var(--status-valid-bg);color:var(--status-valid-color);border-color:var(--status-valid-border);}
.quality-uncertain,.quality-needs_review{background:var(--status-uncertain-bg);color:var(--status-uncertain-color);border-color:var(--status-uncertain-border);}
.quality-error,.quality-processing_error{background:var(--status-error-bg);color:var(--status-error-color);border-color:var(--status-error-border);}
.quality-missing{background:var(--status-missing-bg);color:var(--status-missing-color);border-color:var(--status-missing-border);}
.margin-pill{font-size:.67rem;font-weight:700;border-radius:var(--radius-full);padding:.1rem .4rem;border:1px solid;}
.margin-positive{background:var(--status-valid-bg);color:var(--status-valid-color);border-color:var(--status-valid-border);}
.margin-negative{background:var(--status-error-bg);color:var(--status-error-color);border-color:var(--status-error-border);}
.status-badge-pinned{position:absolute;top:.85rem;right:.85rem;font-size:.62rem;font-weight:700;letter-spacing:.05em;text-transform:capitalize;padding:.15rem .5rem;border-radius:var(--radius-full);border:1px solid;}
.status-badge-valid,.status-badge-verified{background:var(--status-valid-bg);color:var(--status-valid-color);border-color:var(--status-valid-border);}
.status-badge-uncertain,.status-badge-needs_review{background:var(--status-uncertain-bg);color:var(--status-uncertain-color);border-color:var(--status-uncertain-border);}
.status-badge-error,.status-badge-processing_error{background:var(--status-error-bg);color:var(--status-error-color);border-color:var(--status-error-border);}
.status-badge-missing{background:var(--status-missing-bg);color:var(--status-missing-color);border-color:var(--status-missing-border);}

.btn{display:inline-flex;align-items:center;justify-content:center;gap:.4rem;padding:.55rem 1.1rem;border-radius:var(--radius-md);font-size:.875rem;font-weight:600;border:none;cursor:pointer;transition:all var(--transition-fast);letter-spacing:-.01em;white-space:nowrap;flex-shrink:0;}
.btn-primary{background:var(--accent-blue);color:#fff;box-shadow:0 1px 4px rgba(37,99,235,.3);}
.btn-primary:hover{background:var(--accent-blue-deep);box-shadow:0 3px 10px rgba(37,99,235,.4);transform:translateY(-1px);}
.btn-primary:active{transform:translateY(0);}
.btn-secondary{background:var(--bg-tertiary);color:var(--text-primary);border:1px solid var(--border-subtle);}
.btn-secondary:hover{background:var(--bg-card-hover);border-color:var(--border-medium);}
.btn-ghost{background:none;color:var(--text-muted);border:1px solid transparent;}
.btn-ghost:hover{background:var(--bg-tertiary);color:var(--text-primary);border-color:var(--border-subtle);}
.btn-sm{padding:.35rem .75rem;font-size:.8rem;border-radius:var(--radius-sm);}
.btn-xs{padding:.25rem .55rem;font-size:.72rem;border-radius:var(--radius-sm);}
.btn-map{background:rgba(37,99,235,.07);color:var(--accent-blue);border:1px solid rgba(37,99,235,.18);font-size:.75rem;}
.btn-map:hover{background:rgba(37,99,235,.12);}

.pagination-row{display:flex;align-items:center;justify-content:space-between;margin-top:1.25rem;padding:0 .25rem;}
.pagination-info{font-size:.82rem;color:var(--text-muted);}

.glass-panel{background:var(--bg-card);border:1px solid var(--border-subtle);border-radius:var(--radius-lg);box-shadow:var(--shadow-sm);}
.metric-stack{display:flex;flex-direction:column;gap:2px;}
.metric-stack-label{font-size:.68rem;font-weight:600;text-transform:uppercase;letter-spacing:.07em;color:var(--text-muted);}
.metric-stack-value{font-size:1.15rem;font-weight:800;color:var(--text-primary);font-family:var(--font-mono);font-variant-numeric:tabular-nums;letter-spacing:-.03em;}
.metric-stack-note{font-size:.72rem;color:var(--text-muted);margin-top:1px;}

.drawer-backdrop{position:fixed;inset:0;background:rgba(0,0,0,.4);backdrop-filter:blur(4px);z-index:300;display:flex;align-items:stretch;justify-content:flex-end;animation:backdrop-in .25s ease;}
@keyframes backdrop-in{from{opacity:0;}to{opacity:1;}}
.drawer-content{background:var(--bg-secondary);width:min(680px,100vw);height:100%;overflow-y:auto;display:flex;flex-direction:column;box-shadow:-10px 0 40px rgba(0,0,0,.15);animation:drawer-slide-in .3s cubic-bezier(.16,1,.3,1);}
@keyframes drawer-slide-in{from{transform:translateX(60px);opacity:0;}to{transform:translateX(0);opacity:1;}}
.company-profile-header{padding:1.75rem 1.75rem 1.25rem;border-bottom:1px solid var(--border-subtle);background:linear-gradient(135deg,var(--bg-secondary) 0%,var(--bg-tertiary) 100%);}
.company-profile-kpis{display:grid;grid-template-columns:repeat(3,1fr);gap:.75rem;margin-top:1.25rem;}
.company-kpi-card{background:var(--bg-secondary);border:1px solid var(--border-subtle);border-radius:var(--radius-lg);padding:.85rem 1rem;box-shadow:var(--shadow-sm);}
.company-kpi-label{font-size:.67rem;font-weight:600;text-transform:uppercase;letter-spacing:.07em;color:var(--text-muted);margin-bottom:.2rem;}
.company-kpi-value{font-size:1.25rem;font-weight:800;color:var(--text-primary);font-family:var(--font-mono);font-variant-numeric:tabular-nums;letter-spacing:-.03em;line-height:1.1;}
.company-kpi-sub{font-size:.7rem;color:var(--text-muted);margin-top:2px;}
.company-location-map{border-radius:var(--radius-lg);overflow:hidden;border:1px solid var(--border-subtle);height:300px;background:var(--bg-tertiary);position:relative;}
.company-ai-panel{background:linear-gradient(135deg,rgba(124,58,237,.04) 0%,rgba(37,99,235,.03) 100%);border:1px solid rgba(124,58,237,.15);border-radius:var(--radius-xl);padding:1.25rem;margin-bottom:1.25rem;}
.company-ai-heading{display:flex;align-items:center;justify-content:space-between;margin-bottom:.85rem;}
.company-ai-heading strong{font-size:.88rem;font-weight:700;color:var(--text-primary);display:block;}
.company-ai-heading span{font-size:.72rem;color:var(--text-muted);}
.company-ai-actions{display:flex;flex-wrap:wrap;gap:.4rem;margin-bottom:.75rem;}
.company-ai-actions button{font-size:.75rem;font-weight:500;padding:.3rem .65rem;background:var(--bg-secondary);border:1px solid var(--border-subtle);border-radius:var(--radius-full);color:var(--text-secondary);cursor:pointer;transition:all var(--transition-fast);}
.company-ai-actions button:hover{border-color:var(--accent-purple);color:var(--accent-purple);background:rgba(124,58,237,.05);}
.company-ai-form{display:flex;gap:.5rem;align-items:center;}
.company-ai-form input{flex:1;border:1px solid var(--border-subtle);background:var(--bg-secondary);border-radius:var(--radius-md);padding:.45rem .75rem;font-size:.83rem;color:var(--text-primary);outline:none;transition:border-color var(--transition-fast);}
.company-ai-form input:focus{border-color:var(--accent-purple);}
.company-ai-error{background:var(--status-error-bg);color:var(--status-error-color);border:1px solid var(--status-error-border);border-radius:var(--radius-md);padding:.6rem .85rem;font-size:.82rem;margin-top:.75rem;}
.company-ai-answer{background:rgba(37,99,235,.04);border:1px solid rgba(37,99,235,.12);border-radius:var(--radius-lg);padding:.9rem 1rem;font-size:.85rem;line-height:1.65;color:var(--text-secondary);margin-top:.75rem;}
.company-ai-answer small{display:block;margin-top:.5rem;font-size:.72rem;color:var(--text-faint);}
.revenue-cell{display:flex;flex-direction:column;gap:3px;align-items:flex-end;}
.revenue-field-indicator{font-size:.62rem;color:var(--text-faint);font-family:var(--font-mono);}

.category-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:1rem;}
.category-card{background:var(--bg-card);border:1.5px solid var(--border-subtle);border-radius:var(--radius-xl);padding:1.5rem;cursor:pointer;transition:transform var(--transition-spring),box-shadow var(--transition-main),border-color var(--transition-fast);box-shadow:var(--shadow-sm);}
.category-card:hover{transform:translateY(-4px);box-shadow:var(--shadow-lg);border-color:var(--border-highlight);}
.category-card[data-tint="0"]{background:var(--sector-tint-0);border-color:var(--sector-tint-0-border);}
.category-card[data-tint="1"]{background:var(--sector-tint-1);border-color:var(--sector-tint-1-border);}
.category-card[data-tint="2"]{background:var(--sector-tint-2);border-color:var(--sector-tint-2-border);}
.category-card[data-tint="3"]{background:var(--sector-tint-3);border-color:var(--sector-tint-3-border);}
.category-card[data-tint="4"]{background:var(--sector-tint-4);border-color:var(--sector-tint-4-border);}
.category-card[data-tint="5"]{background:var(--sector-tint-5);border-color:var(--sector-tint-5-border);}
.category-card[data-tint="6"]{background:var(--sector-tint-6);border-color:var(--sector-tint-6-border);}
.category-card[data-tint="7"]{background:var(--sector-tint-7);border-color:var(--sector-tint-7-border);}
.category-card-icon-tile{background-color:var(--bg-secondary);border-radius:var(--radius-md);width:44px;height:44px;display:flex;align-items:center;justify-content:center;margin-bottom:1rem;box-shadow:var(--shadow-sm);}
.category-card[data-tint="0"] .category-card-icon-tile{background:var(--sector-tint-0-icon);}
.category-card[data-tint="1"] .category-card-icon-tile{background:var(--sector-tint-1-icon);}
.category-card[data-tint="2"] .category-card-icon-tile{background:var(--sector-tint-2-icon);}
.category-card[data-tint="3"] .category-card-icon-tile{background:var(--sector-tint-3-icon);}
.category-card[data-tint="4"] .category-card-icon-tile{background:var(--sector-tint-4-icon);}
.category-card[data-tint="5"] .category-card-icon-tile{background:var(--sector-tint-5-icon);}
.category-card[data-tint="6"] .category-card-icon-tile{background:var(--sector-tint-6-icon);}
.category-card[data-tint="7"] .category-card-icon-tile{background:var(--sector-tint-7-icon);}

.daily-analytics-panel{background:var(--analytics-panel-bg);border:1px solid var(--border-subtle);border-radius:var(--radius-xl);padding:1.5rem;margin-bottom:1.5rem;box-shadow:var(--shadow-sm);}
.daily-analytics-header{display:flex;align-items:center;justify-content:space-between;margin-bottom:1.25rem;}
.daily-analytics-title{font-size:.72rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--text-muted);}
.daily-stat-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:.75rem;margin-bottom:1.25rem;}
.daily-stat-card{background:var(--bg-tertiary);border:1px solid var(--border-subtle);border-radius:var(--radius-lg);padding:.85rem 1rem;}
.daily-stat-label{font-size:.67rem;font-weight:600;text-transform:uppercase;letter-spacing:.07em;color:var(--text-muted);margin-bottom:.25rem;}
.daily-stat-value{font-size:1.4rem;font-weight:800;color:var(--text-primary);font-variant-numeric:tabular-nums;letter-spacing:-.03em;}
.daily-stat-sub{font-size:.68rem;color:var(--text-muted);margin-top:2px;}
.activity-event-list{display:flex;flex-direction:column;gap:.5rem;}
.activity-event{display:flex;align-items:flex-start;gap:.75rem;padding:.6rem .75rem;background:var(--bg-tertiary);border-radius:var(--radius-md);border-left:3px solid var(--accent-blue);}
.activity-event-icon{flex-shrink:0;color:var(--accent-blue);margin-top:1px;}
.activity-event-body{flex:1;min-width:0;}
.activity-event-company{font-size:.83rem;font-weight:700;color:var(--text-primary);}
.activity-event-desc{font-size:.78rem;color:var(--text-secondary);margin-top:1px;}
.activity-event-time{font-size:.68rem;color:var(--text-muted);font-family:var(--font-mono);margin-top:2px;}

.sector-today-sidebar{background:var(--bg-secondary);border:1px solid var(--border-subtle);border-radius:var(--radius-lg);padding:.85rem;margin-bottom:.75rem;font-size:.82rem;}
.sector-today-sidebar-header{display:flex;align-items:center;gap:.35rem;font-size:.68rem;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:var(--text-muted);margin-bottom:.5rem;}
.sector-today-empty{color:var(--text-faint);font-size:.78rem;font-style:italic;}
.sector-headline{display:flex;align-items:center;gap:.5rem;font-size:1.15rem;font-weight:800;color:var(--text-primary);margin-bottom:.35rem;letter-spacing:-.02em;}
.sector-toggle-row{display:flex;gap:.4rem;margin-bottom:.85rem;}
.sector-toggle-btn{padding:.35rem .85rem;border-radius:var(--radius-full);border:1px solid var(--border-subtle);background:var(--bg-tertiary);color:var(--text-secondary);font-size:.78rem;font-weight:500;cursor:pointer;transition:all var(--transition-fast);}
.sector-toggle-btn.active{background:var(--accent-blue);border-color:var(--accent-blue);color:#fff;font-weight:700;}

.leaderboard-section-heading{display:flex;align-items:center;justify-content:space-between;margin-bottom:.85rem;}
.leaderboard-section-title{display:flex;align-items:center;gap:.5rem;font-size:.72rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--text-muted);}

.ai-floating-button{position:fixed;bottom:1.5rem;right:1.5rem;z-index:200;display:flex;align-items:center;gap:.5rem;background:linear-gradient(135deg,var(--accent-purple) 0%,var(--accent-blue-deep) 100%);color:#fff;border:none;border-radius:var(--radius-full);padding:.7rem 1.2rem;font-size:.88rem;font-weight:700;cursor:pointer;box-shadow:0 4px 20px rgba(124,58,237,.4);transition:transform var(--transition-spring),box-shadow var(--transition-main);}
.ai-floating-button:hover{transform:translateY(-3px) scale(1.03);box-shadow:0 8px 28px rgba(124,58,237,.5);}
.ai-floating-button.is-open{opacity:0;pointer-events:none;transform:scale(.8);}
.ai-panel-overlay{position:fixed;inset:0;z-index:200;display:flex;align-items:flex-end;justify-content:flex-end;padding:1.5rem;pointer-events:none;}
.ai-panel{pointer-events:all;width:min(420px,calc(100vw - 3rem));max-height:80vh;background:var(--ai-panel-bg);border:1px solid var(--ai-panel-border);border-radius:var(--radius-xl);box-shadow:var(--shadow-xl);display:flex;flex-direction:column;overflow:hidden;animation:ai-panel-in .3s cubic-bezier(.16,1,.3,1);}
@keyframes ai-panel-in{from{opacity:0;transform:translateY(20px) scale(.96);}to{opacity:1;transform:translateY(0) scale(1);}}
.ai-panel-header{padding:1rem 1.25rem;border-bottom:1px solid var(--ai-panel-border);display:flex;align-items:center;justify-content:space-between;background:linear-gradient(135deg,rgba(124,58,237,.06) 0%,rgba(37,99,235,.04) 100%);}
.ai-panel-title{display:flex;align-items:center;gap:.5rem;font-size:.9rem;font-weight:700;color:var(--text-primary);}
.ai-panel-badge{font-size:.6rem;font-weight:700;letter-spacing:.07em;text-transform:uppercase;background:rgba(124,58,237,.1);color:var(--accent-purple);border:1px solid rgba(124,58,237,.2);border-radius:var(--radius-full);padding:.15rem .45rem;}
.ai-messages{flex:1;overflow-y:auto;padding:1rem;display:flex;flex-direction:column;gap:.75rem;}
.ai-bubble{max-width:88%;border-radius:var(--radius-lg);padding:.7rem .9rem;font-size:.85rem;line-height:1.6;border:1px solid var(--ai-bubble-border);}
.ai-bubble.user{align-self:flex-end;background:var(--ai-bubble-user-bg);color:#fff;border-color:transparent;border-radius:var(--radius-lg) var(--radius-lg) 4px var(--radius-lg);}
.ai-bubble.assistant{align-self:flex-start;background:var(--ai-bubble-ai-bg);color:var(--text-primary);border-radius:var(--radius-lg) var(--radius-lg) var(--radius-lg) 4px;}
.ai-bubble.thinking{color:var(--text-muted);font-style:italic;}
.ai-bubble small{display:block;font-size:.7rem;color:var(--text-faint);margin-top:.4rem;}
.ai-input-form{padding:.85rem 1rem;border-top:1px solid var(--ai-panel-border);display:flex;gap:.5rem;}
.ai-input-form input{flex:1;border:1px solid var(--border-subtle);background:var(--bg-tertiary);color:var(--text-primary);border-radius:var(--radius-md);padding:.5rem .75rem;font-size:.85rem;outline:none;transition:border-color var(--transition-fast);}
.ai-input-form input:focus{border-color:var(--accent-purple);}
.ai-suggested-questions{display:flex;flex-wrap:wrap;gap:.35rem;padding:0 1rem .75rem;}
.ai-suggested-questions button{font-size:.72rem;font-weight:500;padding:.28rem .6rem;background:var(--bg-tertiary);border:1px solid var(--border-subtle);border-radius:var(--radius-full);color:var(--text-secondary);cursor:pointer;transition:all var(--transition-fast);}
.ai-suggested-questions button:hover{border-color:var(--accent-purple);color:var(--accent-purple);}

.norway-map-section{background:var(--bg-secondary);border:1px solid var(--border-subtle);border-radius:var(--radius-xl);overflow:hidden;margin-top:1.5rem;box-shadow:var(--shadow-sm);}
.norway-map-header{padding:1.1rem 1.5rem;border-bottom:1px solid var(--border-subtle);display:flex;align-items:center;justify-content:space-between;background:var(--bg-tertiary);}
.norway-map-title{display:flex;align-items:center;gap:.5rem;font-size:.72rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--text-muted);}
.norway-map-container{height:520px;position:relative;background:var(--bg-tertiary);}
.leaflet-popup-content-wrapper{border-radius:var(--radius-lg) !important;box-shadow:var(--shadow-lg) !important;border:1px solid var(--border-subtle) !important;background:var(--bg-secondary) !important;color:var(--text-primary) !important;padding:0 !important;}
.leaflet-popup-content{margin:0 !important;width:auto !important;min-width:200px;}
.leaflet-popup-tip{background:var(--bg-secondary) !important;}
.map-popup-card{padding:1rem;min-width:200px;}
.map-popup-rank{font-size:.65rem;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:var(--accent-blue);margin-bottom:.3rem;}
.map-popup-name{font-size:.9rem;font-weight:800;color:var(--text-primary);margin-bottom:.25rem;}
.map-popup-revenue{font-size:1rem;font-weight:800;font-family:var(--font-mono);font-variant-numeric:tabular-nums;color:var(--accent-blue);margin-bottom:.4rem;}
.map-popup-meta{font-size:.75rem;color:var(--text-muted);}
.map-legend{position:absolute;bottom:1rem;left:1rem;z-index:500;background:var(--bg-secondary);border:1px solid var(--border-subtle);border-radius:var(--radius-lg);padding:.75rem 1rem;box-shadow:var(--shadow-md);display:flex;flex-direction:column;gap:.4rem;}
.map-legend-item{display:flex;align-items:center;gap:.4rem;font-size:.75rem;color:var(--text-secondary);}
.map-legend-dot{width:10px;height:10px;border-radius:50%;flex-shrink:0;}

.performance-graph-wrapper{background:var(--bg-card);border:1px solid var(--border-subtle);border-radius:var(--radius-xl);padding:1.5rem;margin-bottom:1.5rem;box-shadow:var(--shadow-sm);}
.perf-kpi-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:.75rem;margin-bottom:1.5rem;}
.perf-kpi{background:var(--bg-tertiary);border:1px solid var(--border-subtle);border-radius:var(--radius-lg);padding:.85rem 1rem;}
.perf-kpi-label{font-size:.67rem;font-weight:600;text-transform:uppercase;letter-spacing:.07em;color:var(--text-muted);margin-bottom:.25rem;}
.perf-kpi-value{font-size:1.15rem;font-weight:800;color:var(--text-primary);font-family:var(--font-mono);font-variant-numeric:tabular-nums;letter-spacing:-.03em;}
.perf-kpi-sub{font-size:.7rem;color:var(--text-muted);margin-top:2px;}
.time-range-selector{display:flex;gap:.3rem;margin-bottom:1rem;flex-wrap:wrap;}
.time-range-btn{padding:.3rem .65rem;border-radius:var(--radius-md);border:1px solid var(--border-subtle);background:var(--bg-tertiary);color:var(--text-muted);font-size:.75rem;font-weight:600;font-family:var(--font-mono);cursor:pointer;transition:all var(--transition-fast);}
.time-range-btn:hover{color:var(--text-primary);border-color:var(--border-medium);background:var(--bg-secondary);}
.time-range-btn.active{background:var(--accent-blue);border-color:var(--accent-blue);color:#fff;box-shadow:0 2px 6px rgba(37,99,235,.3);}
.metric-tabs{display:flex;gap:.3rem;margin-bottom:1rem;}
.metric-tab{padding:.3rem .7rem;border-radius:var(--radius-md);border:1px solid var(--border-subtle);background:var(--bg-tertiary);color:var(--text-muted);font-size:.75rem;font-weight:600;cursor:pointer;transition:all var(--transition-fast);}
.metric-tab:hover{color:var(--text-primary);border-color:var(--border-medium);}
.metric-tab.active{background:var(--bg-secondary);border-color:var(--accent-blue);color:var(--accent-blue);font-weight:700;}

.table-container{overflow-x:auto;border-radius:var(--radius-lg);border:1px solid var(--table-border);background:var(--bg-secondary);}
.leaderboard-table{width:100%;border-collapse:collapse;font-size:.85rem;}
.leaderboard-table thead tr{background:var(--table-header-bg);}
.leaderboard-table th{padding:.7rem .85rem;text-align:left;font-size:.68rem;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:var(--text-muted);border-bottom:1px solid var(--table-border);white-space:nowrap;}
.leaderboard-table td{padding:.7rem .85rem;border-bottom:1px solid var(--table-border);vertical-align:middle;}
.leaderboard-table tbody tr{transition:background var(--transition-fast);cursor:pointer;}
.leaderboard-table tbody tr:last-child td{border-bottom:none;}
.leaderboard-table tbody tr:hover{background:var(--table-row-hover);}
.company-cell{display:flex;flex-direction:column;gap:2px;}
.company-name{display:flex;align-items:center;gap:.4rem;font-weight:700;color:var(--text-primary);}

.upload-page{max-width:760px;}
.upload-zone{border:2px dashed var(--border-medium);border-radius:var(--radius-xl);padding:3rem;text-align:center;cursor:pointer;transition:all var(--transition-fast);background:var(--bg-secondary);}
.upload-zone:hover,.upload-zone.drag-over{border-color:var(--accent-blue);background:rgba(37,99,235,.03);}
.upload-zone-icon{width:56px;height:56px;border-radius:var(--radius-xl);background:rgba(37,99,235,.08);display:flex;align-items:center;justify-content:center;margin:0 auto 1rem;color:var(--accent-blue);}
.upload-zone h3{font-size:1.05rem;font-weight:700;color:var(--text-primary);margin-bottom:.35rem;}
.upload-zone p{font-size:.85rem;color:var(--text-muted);}
.upload-progress{height:6px;background:var(--bg-tertiary);border-radius:3px;overflow:hidden;margin:.75rem 0;}
.upload-progress-fill{height:100%;background:linear-gradient(90deg,var(--accent-blue) 0%,var(--accent-purple) 100%);border-radius:3px;transition:width .4s ease;}

.methodology-section{background:var(--bg-card);border:1px solid var(--border-subtle);border-radius:var(--radius-xl);padding:2rem;margin-bottom:1.5rem;box-shadow:var(--shadow-sm);}
.methodology-step{display:flex;gap:1rem;align-items:flex-start;padding:1rem 0;border-bottom:1px solid var(--border-subtle);}
.methodology-step:last-child{border-bottom:none;}
.methodology-step-num{width:32px;height:32px;border-radius:50%;background:rgba(37,99,235,.1);color:var(--accent-blue);display:flex;align-items:center;justify-content:center;font-size:.85rem;font-weight:800;font-family:var(--font-mono);flex-shrink:0;}

@keyframes fade-slide-up{from{opacity:0;transform:translateY(16px);}to{opacity:1;transform:translateY(0);}}
.fade-slide-up{animation:fade-slide-up .45s cubic-bezier(.16,1,.3,1) both;}
@keyframes spin{to{transform:rotate(360deg);}}
.spin{animation:spin 1s linear infinite;}

@media(max-width:900px){
.nav-links{display:none;}.ai-search-container{display:none;}.search-input-wrapper{width:180px;}
.podium-section{grid-template-columns:1fr;}
.hero-stats-row{flex-direction:column;}
.hero-stat{border-right:none;border-bottom:1px solid var(--border-subtle);padding:.85rem 1.25rem;}
.hero-stat:last-child{border-bottom:none;}
.financial-col{min-width:120px;}.sparkline-col{display:none;}
.norway-map-container{height:360px;}.company-profile-kpis{grid-template-columns:repeat(2,1fr);}
}
@media(max-width:640px){
.main-content{padding:1rem .85rem 3rem;}.hero-header{padding:2rem 0 1.5rem;}.hero-title{font-size:2rem;}
.hero-subtitle{font-size:.95rem;}.nav-container{padding:0 1rem;}.search-input-wrapper{width:150px;}
.leaderboard-row{flex-wrap:wrap;gap:.65rem;}.actions-col{flex-direction:row;}
.ai-floating-button span{display:none;}.ai-floating-button{padding:.75rem;}
.ai-panel{width:calc(100vw - 2rem);}.drawer-content{width:100vw;}
.category-grid{grid-template-columns:1fr;}.norway-map-container{height:280px;}.ticker-card{min-width:160px;}
}
@media(prefers-reduced-motion:reduce){
*,*::before,*::after{animation-duration:.01ms !important;animation-iteration-count:1 !important;transition-duration:.01ms !important;}
.ticker-track{animation:none;}
}
"""

with open('src/index.css', 'w', encoding='utf-8') as f:
    f.write(css_part1)
    f.write(css_part2)

print('CSS written successfully, size:', len(css_part1) + len(css_part2))
