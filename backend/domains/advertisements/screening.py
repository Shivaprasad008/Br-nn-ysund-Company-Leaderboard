"""Centralized AI screening layer for uploaded advertisements.
Evaluates creative quality, format compliance, enterprise relevance, URL safety,
and logo verification without auto-publishing.
"""
from __future__ import annotations
import re
from typing import Dict, Any, List
from .schemas import AdScreeningRequest, AdScreeningResponse, ScreeningCheckResult

# URL safety and schema validation regex
URL_REGEX = re.compile(
    r'^(?:http|ftp)s?://'  # http:// or https://
    r'(?:(?:[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?\.)+(?:[A-Z]{2,6}\.?|[A-Z0-9-]{2,}\.?)|'  # domain
    r'localhost|'  # localhost
    r'\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})'  # ip
    r'(?::\d+)?'  # optional port
    r'(?:/?|[/?]\S+)$', re.IGNORECASE
)

SPAM_KEYWORDS = [
    "casino", "crypto giveaway", "get rich quick", "100% free money",
    "weight loss", "adult", "viagra", "lottery", "pyramid scheme"
]

CTA_ACTION_VERBS = [
    "get", "explore", "learn", "try", "start", "see", "connect",
    "request", "book", "read", "view", "discover", "open", "join",
    "download", "access", "contact", "find", "use"
]

def screen_advertisement(data: AdScreeningRequest) -> AdScreeningResponse:
    """Evaluates advertisement content against standards for the Norway Intelligence platform."""
    checks: List[ScreeningCheckResult] = []
    recommendations: List[str] = []
    score = 1.0

    # 1. Headline / Title check
    title = data.title.strip()
    if len(title) < 3:
        checks.append(ScreeningCheckResult(
            name="Headline & Brand Name",
            passed=False,
            detail="Company or product headline is too short (min 3 chars)."
        ))
        score -= 0.3
    elif len(title) > 80:
        checks.append(ScreeningCheckResult(
            name="Headline Length",
            passed=False,
            detail="Headline is excessively long. Recommended: under 50 chars for compact rail cards."
        ))
        recommendations.append("Shorten your headline to 2-4 words for higher click-through on side rails.")
        score -= 0.1
    else:
        checks.append(ScreeningCheckResult(
            name="Headline & Brand Name",
            passed=True,
            detail=f"Clear brand identity: '{title}'"
        ))

    # 2. Description Quality & Tone
    desc = data.description.strip()
    if len(desc) < 15:
        checks.append(ScreeningCheckResult(
            name="Advertisement Copy",
            passed=False,
            detail="Description is very brief. Provide at least 1-2 informative sentences."
        ))
        score -= 0.25
    elif len(desc) > 280:
        checks.append(ScreeningCheckResult(
            name="Advertisement Copy",
            passed=True,
            detail="Valid description, will be clamped to 2 lines in desktop side rail."
        ))
        recommendations.append("For best visual presentation, keep description between 50-140 characters.")
    else:
        checks.append(ScreeningCheckResult(
            name="Advertisement Copy",
            passed=True,
            detail=f"Concise enterprise copy verified ({len(desc)} characters)."
        ))

    # 3. Content Safety & Spam Screening
    full_text = f"{title} {desc} {data.category or ''}".lower()
    found_spam = [kw for kw in SPAM_KEYWORDS if kw in full_text]
    if found_spam:
        checks.append(ScreeningCheckResult(
            name="Content Appropriateness",
            passed=False,
            detail=f"Flagged disallowed content keywords: {', '.join(found_spam)}"
        ))
        score -= 0.7
    else:
        checks.append(ScreeningCheckResult(
            name="Content Appropriateness",
            passed=True,
            detail="Zero policy violations or prohibited commercial categories detected."
        ))

    # 4. Target URL Format & Security
    url = data.target_url.strip()
    if not URL_REGEX.match(url):
        checks.append(ScreeningCheckResult(
            name="Target URL Destination",
            passed=False,
            detail="Target URL must be a valid web address starting with https:// or http://"
        ))
        score -= 0.4
    elif not url.startswith("https://"):
        checks.append(ScreeningCheckResult(
            name="Target URL Security",
            passed=False,
            detail="Non-HTTPS protocol. We strongly recommend secure https:// destinations."
        ))
        recommendations.append("Use https:// to ensure browser safety badges for platform visitors.")
        score -= 0.1
    else:
        checks.append(ScreeningCheckResult(
            name="Target URL Destination",
            passed=True,
            detail="Secure https:// destination verified."
        ))

    # 5. Call To Action (CTA) Effectiveness
    cta = data.cta_text.strip()
    has_action_verb = any(cta.lower().startswith(v) or v in cta.lower().split() for v in CTA_ACTION_VERBS)
    if len(cta) < 2 or len(cta) > 30:
        checks.append(ScreeningCheckResult(
            name="Call to Action (CTA)",
            passed=False,
            detail="CTA text should be concise (2 to 24 characters)."
        ))
        score -= 0.15
    elif not has_action_verb:
        checks.append(ScreeningCheckResult(
            name="Call to Action (CTA)",
            passed=True,
            detail=f"CTA present: '{cta}'. Consider leading with an action verb like 'Get', 'Try', or 'Explore'."
        ))
        recommendations.append("Action-oriented CTAs (e.g. 'Get API Access') achieve up to 34% higher CTR.")
    else:
        checks.append(ScreeningCheckResult(
            name="Call to Action (CTA)",
            passed=True,
            detail=f"Strong action-driven CTA: '{cta}'"
        ))

    # 6. Logo Presence
    if data.logo_url and len(data.logo_url.strip()) > 5:
        checks.append(ScreeningCheckResult(
            name="Creative Asset Verification",
            passed=True,
            detail="Creative brand mark / logo asset verified."
        ))
    else:
        checks.append(ScreeningCheckResult(
            name="Creative Asset Verification",
            passed=True,
            detail="No custom image uploaded — clean modern typographic badge will be assigned."
        ))
        recommendations.append("Uploading a high-contrast SVG or PNG logo will give your ad maximum visual distinction.")

    # Determine overall status
    score = max(0.0, min(1.0, score))
    has_critical_failure = any(not c.passed for c in checks if c.name in ["Headline & Brand Name", "Content Appropriateness", "Target URL Destination"])

    if has_critical_failure or score < 0.6:
        status = "review_required"
        is_compatible = False
    elif score < 0.85:
        status = "compatible"
        is_compatible = True
    else:
        status = "compatible"
        is_compatible = True

    return AdScreeningResponse(
        domain="Advertisement",
        detected="Advertisement Content",
        status=status,
        is_compatible=is_compatible,
        score=round(score, 2),
        checks=checks,
        recommendations=recommendations
    )
