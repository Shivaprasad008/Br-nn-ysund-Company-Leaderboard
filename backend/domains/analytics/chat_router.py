"""FastAPI router for AI assistant interactions, queries, health, and dataset comparison."""
from __future__ import annotations

import json
import logging
import os
import re
import sqlite3
import uuid
from typing import Any, Optional

from fastapi import APIRouter, Depends, HTTPException

from backend.core.database import get_db
from backend.domains.analytics.schemas import (
    AIChatRequest, CompanyAIRequest, DatasetCompareRequest
)
from backend.domains.analytics.ai_tools import (
    format_amount, display_field, query_leaderboard_rows,
    search_companies_db, get_biggest_movers, get_company_context
)
from backend.domains.analytics.ai_engine import (
    classify_intent, openai_available, call_openai,
    build_system_prompt, build_grounded_answer
)
from data_pipeline.normalize import normalize_org_number

logger = logging.getLogger("analytics.chat_router")

router = APIRouter(prefix="/api", tags=["Analytics"])


def _make_response(
    intent: str,
    answer: str,
    data: Any = None,
    actions: list[dict] | None = None,
    sources: list[dict] | None = None,
    session_id: str | None = None,
    request_id: str | None = None,
) -> dict[str, Any]:
    return {
        "intent": intent,
        "answer": answer,
        "data": data,
        "actions": actions or [],
        "sources": sources or [{"type": "Official BRREG", "reference": "Enhetsregisteret / Regnskapsregisteret"}],
        "session_id": session_id or str(uuid.uuid4()),
        "request_id": request_id or str(uuid.uuid4()),
        "mode": "hybrid_openai" if openai_available() else "grounded_db",
    }


@router.get("/ai/health")
def ai_health():
    """Checks AI system health and reports operating mode."""
    if not openai_available():
        return {
            "ai_available": True,
            "mode": "grounded_db",
            "model": "BRREG Grounded Engine",
            "reason": "Verified BRREG Database Grounding Active (Add OPENAI_API_KEY to backend .env for LLM synthesis)",
        }
    try:
        call_openai("You are a health check assistant. Reply with exactly: OK", "Health check")
        return {
            "ai_available": True,
            "mode": "hybrid_openai",
            "model": os.getenv("OPENAI_MODEL", "gpt-4o-mini"),
            "reason": "OpenAI API is reachable and responding.",
        }
    except Exception as exc:
        return {
            "ai_available": True,
            "mode": "grounded_db",
            "model": "BRREG Grounded Engine",
            "reason": f"OpenAI unavailable ({str(exc)[:60]}). Using verified database intelligence engine.",
        }


@router.post("/datasets/compare")
def compare_datasets(payload: DatasetCompareRequest, db: sqlite3.Connection = Depends(get_db)):
    """Compare two imported datasets side by side."""
    for import_id in (payload.left_import_id, payload.right_import_id):
        if not db.execute("SELECT 1 FROM imports WHERE id=?", (import_id,)).fetchone():
            raise HTTPException(404, f"Import {import_id} not found")
    left = db.execute("SELECT * FROM import_rows WHERE import_id=?", (payload.left_import_id,)).fetchall()
    right = db.execute("SELECT * FROM import_rows WHERE import_id=?", (payload.right_import_id,)).fetchall()
    left_map = {(r["org_number"], r["financial_year"]): dict(r) for r in left}
    right_map = {(r["org_number"], r["financial_year"]): dict(r) for r in right}
    added, removed, changed = [], [], []
    for key in sorted(set(right_map) - set(left_map)):
        added.append(right_map[key])
    for key in sorted(set(left_map) - set(right_map)):
        removed.append(left_map[key])
    for key in sorted(set(left_map) & set(right_map)):
        differences = {
            field: (left_map[key].get(field), right_map[key].get(field))
            for field in ("company_name", "revenue", "operating_profit", "annual_result", "currency")
            if left_map[key].get(field) != right_map[key].get(field)
        }
        if differences:
            changed.append({"org_number": key[0], "financial_year": key[1], "differences": differences})
    return {
        "left_import_id": payload.left_import_id,
        "right_import_id": payload.right_import_id,
        "added": added,
        "removed": removed,
        "changed": changed
    }


@router.post("/ai/analyze")
def ai_analyze(payload: dict[str, Any], db: sqlite3.Connection = Depends(get_db)):
    """Generate advisory executive analysis for a single company."""
    org_number = payload.get("org_number")
    if not org_number:
        return {"available": False, "status": "missing_param", "message": "Missing org_number", "analysis": None}

    clean_org = normalize_org_number(str(org_number))
    if not clean_org:
        return {"available": False, "status": "invalid_org", "message": "Invalid org number", "analysis": None}

    context = get_company_context(db, clean_org)
    if not context:
        return {"available": False, "status": "not_found", "message": "Company not found", "analysis": None}

    c = context.get("company", {})
    f = context.get("financials", {})
    r = context.get("ranking", {})

    analysis_text = (
        f"Official Performance Analysis for {c.get('name')} ({clean_org}):\n\n"
        f"• Verified Revenue: {format_amount(f.get('revenue'), f.get('currency'))} ({f.get('year') or 'Latest Reported'})\n"
        f"• Operating Profit: {format_amount(f.get('operating_profit'), f.get('currency'))}\n"
        f"• National Rank: #{r.get('national_rank', 'N/A')} across Norwegian registered enterprises\n"
        f"• Sector: {c.get('industry', 'N/A')} (Rank #{r.get('sector_rank', 'N/A')} in category)\n"
        f"• Employee Base: {c.get('employees', 'N/A')} registered personnel\n"
        f"• Headquarters: {c.get('city') or c.get('municipality') or 'Norway'}\n"
        f"• Status: Deterministic BRREG statutory accounting data."
    )

    if openai_available():
        try:
            enhanced = call_openai(
                "You are Norway Company AI. Provide a 2-3 sentence executive financial summary based strictly on this verified data. Never fabricate numbers.",
                analysis_text
            )
            if enhanced and len(enhanced) > 20:
                analysis_text = enhanced
        except Exception as exc:
            logger.warning("OpenAI enhance failed: %s", exc)

    return {
        "available": True,
        "status": "online",
        "message": "Analysis generated successfully",
        "analysis": analysis_text,
        "mode": "hybrid_openai" if openai_available() else "grounded_db"
    }


@router.post("/ai/company")
def company_ai(payload: CompanyAIRequest, db: sqlite3.Connection = Depends(get_db)):
    """Return a deterministic, read-only answer grounded in one canonical org number."""
    request_id = str(uuid.uuid4())
    org = normalize_org_number(payload.org_number)
    if not org:
        raise HTTPException(400, "Invalid organization number")
    context = get_company_context(db, org)
    if not context:
        raise HTTPException(404, "Company not found")

    comparison = None
    if payload.compare_org_number:
        compare_org = normalize_org_number(payload.compare_org_number)
        if compare_org == org:
            raise HTTPException(400, "Comparison company must be different")
        if compare_org:
            comparison = get_company_context(db, compare_org)

    answer = ""
    source_types = ["Official BRREG", "Calculated"]
    if openai_available():
        try:
            db_context_str = json.dumps({
                "company": context.get("company"),
                "financials": context.get("financials"),
                "ranking": context.get("ranking"),
                "growth": context.get("growth"),
                "comparison": comparison,
            }, ensure_ascii=False, default=str)
            answer = call_openai(build_system_prompt(db_context_str), payload.question)
            source_types = ["Official BRREG", "Calculated", "AI Interpretation"]
        except Exception as exc:
            logger.warning("OpenAI failed for company AI, using grounded fallback: %s", exc)

    if not answer:
        answer = build_grounded_answer(payload.question, context, comparison)

    return {
        "available": True,
        "status": "grounded",
        "org_number": org,
        "context": context,
        "comparison_context": comparison,
        "answer": answer,
        "mutations_allowed": False,
        "source_types": source_types,
        "request_id": request_id,
    }


@router.post("/ai/chat")
def ai_chat(payload: AIChatRequest, db: sqlite3.Connection = Depends(get_db)):
    """Central AI chat assistant endpoint grounded strictly in real BRREG data."""
    request_id = str(uuid.uuid4())
    intent = classify_intent(payload.message)

    # 1. Immediate navigation intents
    if intent == "open_leaderboard":
        return _make_response(
            intent="open_leaderboard",
            answer="Opening the leaderboard for you.",
            actions=[{"label": "View Leaderboard", "type": "navigation", "route": "/leaderboard"}],
            session_id=payload.session_id,
            request_id=request_id,
        )

    if intent == "upload_data":
        return _make_response(
            intent="upload_data",
            answer="You can upload company data (CSV, XLSX, JSON, PDF) to compare financial performance and update rankings.",
            actions=[{"label": "Upload Company Data", "type": "navigation", "route": "/upload"}],
            session_id=payload.session_id,
            request_id=request_id,
        )

    # 2. Company Context check: If client passed an active company context
    context_org = None
    if payload.context:
        context_org = payload.context.get("org_number") or payload.context.get("company_org_number")

    if context_org and intent != "leaderboard_query":
        clean_ctx_org = normalize_org_number(str(context_org))
        if clean_ctx_org:
            ctx = get_company_context(db, clean_ctx_org)
            if ctx:
                comp_ctx = None
                comp_match = re.search(r"(?:vs|versus|compare with|compare to)\s+([a-zA-Z0-9æøåÆØÅ\s]+)", payload.message, re.IGNORECASE)
                if comp_match:
                    other_query = comp_match.group(1).strip()
                    other_results = search_companies_db(db, other_query, limit=1)
                    if other_results:
                        comp_ctx = get_company_context(db, other_results[0]["org_number"])

                raw_answer = build_grounded_answer(payload.message, ctx, comp_ctx)
                answer = raw_answer
                if openai_available():
                    try:
                        ctx_str = json.dumps(ctx, ensure_ascii=False, default=str)
                        enhanced = call_openai(build_system_prompt(ctx_str), payload.message)
                        if enhanced and len(enhanced) > 10:
                            answer = enhanced
                    except Exception as exc:
                        logger.warning("OpenAI call failed for context query: %s", exc)
                        answer = raw_answer

                c_name = ctx.get("company", {}).get("name", "Company")
                return _make_response(
                    intent="company_context_query",
                    answer=answer,
                    data=ctx,
                    actions=[{"label": f"View {c_name}", "type": "company", "org_number": clean_ctx_org}],
                    sources=[{"type": "Official BRREG", "reference": "Enhetsregisteret / Regnskapsregisteret"}],
                    session_id=payload.session_id,
                    request_id=request_id,
                )

    # 3. Leaderboard Queries (e.g. #1, Top 5, Top 10, sector rankings)
    if intent == "leaderboard_query":
        category = None
        for candidate in ("software", "it", "construction", "restaurant", "hospitality",
                          "real estate", "retail", "consulting", "energy", "industrial",
                          "marketing", "media"):
            if candidate in payload.message.lower():
                category = candidate
                break

        top_count_match = re.search(r"\btop\s*(\d+)\b", payload.message.lower())
        limit = min(int(top_count_match.group(1)), 20) if top_count_match else (5 if "top" in payload.message.lower() else 1)
        rows = query_leaderboard_rows(db, limit=limit, category=category)

        if not rows:
            return _make_response(
                intent="leaderboard_query",
                answer="No company revenue data is currently available in the dataset. Run the data pipeline to fetch real BRREG data.",
                session_id=payload.session_id,
                request_id=request_id
            )

        if limit == 1:
            row = rows[0]
            scope = f" in the {row['category_name']} sector" if category else ""
            quality_note = " (data needs review)" if row["extraction_status"] == "uncertain" else ""
            raw_answer = (
                f"🏆 The #1 company{scope} by latest available verified operating revenue is "
                f"{row['name']} ({row['org_number']}), with {format_amount(row['revenue'], row['currency'])} "
                f"in {row['financial_year']}{quality_note}."
            )
            actions = [
                {"label": "View Company Profile", "type": "company", "org_number": row["org_number"]},
                {"label": "View Full Leaderboard", "type": "navigation", "route": "/leaderboard"},
            ]
        else:
            lines = [
                f"{i}. {r['name']} ({r['org_number']}) — {format_amount(r['revenue'], r['currency'])} ({r['financial_year']})"
                for i, r in enumerate(rows, 1)
            ]
            scope = f" in the {category} sector" if category else ""
            raw_answer = f"Top {len(rows)} companies{scope} by verified statutory operating revenue:\n" + "\n".join(lines)
            actions = [
                {"label": f"View #{1} {rows[0]['name']}", "type": "company", "org_number": rows[0]["org_number"]},
                {"label": "View Full Leaderboard", "type": "navigation", "route": "/leaderboard"}
            ]

        answer = raw_answer
        if openai_available():
            try:
                enhanced = call_openai(
                    "You are Norway Company AI. Keep the factual data exactly as given, only rephrase naturally in 2-3 sentences. NEVER change any numbers or company names.",
                    f"Question: {payload.message}\nFactual data: {raw_answer}"
                )
                if enhanced and len(enhanced) > 10:
                    answer = enhanced
            except Exception:
                answer = raw_answer

        return _make_response(
            intent="leaderboard_query",
            answer=answer,
            data={"rows": rows, "category": category},
            actions=actions,
            sources=[{"type": "Official BRREG", "reference": "Regnskapsregisteret"}],
            session_id=payload.session_id,
            request_id=request_id,
        )

    # 4. Biggest Movers Query
    if intent == "biggest_movers":
        movers = get_biggest_movers(db, limit=5)
        gainers = movers.get("top_gainers", [])
        losers = movers.get("top_losers", [])

        if not gainers and not losers:
            answer = "Not enough multi-year financial data is available to calculate revenue movers yet. Run the data pipeline to fetch more BRREG data."
        else:
            parts = []
            if gainers:
                top_lines = [
                    f"{i}. {r['name']} — +{r['growth_pct']:.1f}% ({format_amount(r['curr_revenue'], r['currency'])} in {r['curr_year']})"
                    for i, r in enumerate(gainers, 1)
                ]
                parts.append("📈 Biggest Revenue Gainers:\n" + "\n".join(top_lines))
            if losers:
                bot_lines = [
                    f"{i}. {r['name']} — {r['growth_pct']:.1f}% ({format_amount(r['curr_revenue'], r['currency'])} in {r['curr_year']})"
                    for i, r in enumerate(losers, 1)
                ]
                parts.append("📉 Biggest Revenue Declines:\n" + "\n".join(bot_lines))
            answer = "\n\n".join(parts)

        actions = [{"label": "View Leaderboard", "type": "navigation", "route": "/leaderboard"}]
        if gainers:
            actions.insert(0, {"label": f"View {gainers[0]['name']}", "type": "company", "org_number": gainers[0]["org_number"]})

        return _make_response(
            intent="biggest_movers",
            answer=answer,
            data=movers,
            actions=actions,
            session_id=payload.session_id,
            request_id=request_id,
        )

    # 5. Company Comparison Query
    if intent == "company_comparison":
        comp_parts = re.split(r"\b(?:vs|versus|compare|and)\b", payload.message, flags=re.IGNORECASE)
        valid_parts = [p.strip() for p in comp_parts if len(p.strip()) >= 2]
        if len(valid_parts) >= 2:
            res1 = search_companies_db(db, valid_parts[0], limit=1)
            res2 = search_companies_db(db, valid_parts[1], limit=1)
            if res1 and res2:
                ctx1 = get_company_context(db, res1[0]["org_number"])
                ctx2 = get_company_context(db, res2[0]["org_number"])
                answer = build_grounded_answer(payload.message, ctx1, ctx2)
                return _make_response(
                    intent="company_comparison",
                    answer=answer,
                    data={"company1": ctx1, "company2": ctx2},
                    actions=[
                        {"label": f"View {res1[0]['name']}", "type": "company", "org_number": res1[0]["org_number"]},
                        {"label": f"View {res2[0]['name']}", "type": "company", "org_number": res2[0]["org_number"]},
                    ],
                    sources=[{"type": "Official BRREG", "reference": "Enhetsregisteret / Regnskapsregisteret"}],
                    session_id=payload.session_id,
                    request_id=request_id,
                )

    # 6. Company Search / Direct Company Question
    if intent == "company_search" or any(k in payload.message.lower() for k in ("revenue", "profit", "rank", "employees")):
        q = payload.message
        for prefix in ("find ", "search ", "look up ", "tell me about ", "show me ", "info on ",
                       "information on ", "details on ", "what is ", "who is ", "about company ",
                       "financials for ", "profile of "):
            if q.lower().startswith(prefix):
                q = q[len(prefix):]
                break

        # Clean search target
        q_clean = re.sub(r"('s|’s)?\s*(latest|verified)?\s*(operating profit|revenue|profit|margin|employees|rank|standing|history|\?)", "", q, flags=re.IGNORECASE).strip()
        search_target = q_clean if len(q_clean) >= 2 else q.strip()

        results = search_companies_db(db, search_target, limit=5)
        if not results and search_target != q.strip():
            results = search_companies_db(db, q.strip(), limit=5)

        if results:
            if len(results) == 1 or results[0]["name"].lower().startswith(search_target.lower()):
                r = results[0]
                ctx = get_company_context(db, r["org_number"])
                raw_answer = build_grounded_answer(payload.message, ctx)
                actions = [
                    {"label": f"View {r['name']}", "type": "company", "org_number": r["org_number"]},
                ]
                answer = raw_answer
                if openai_available():
                    try:
                        ctx_str = json.dumps({"results": results[:1]}, ensure_ascii=False, default=str)
                        enhanced = call_openai(
                            build_system_prompt(ctx_str),
                            f"Question: {payload.message}\nDatabase results: {raw_answer}"
                        )
                        if enhanced and len(enhanced) > 10:
                            answer = enhanced
                    except Exception:
                        answer = raw_answer

                return _make_response(
                    intent="company_search",
                    answer=answer,
                    data={"results": results},
                    actions=actions,
                    sources=[{"type": "Official BRREG", "reference": "Enhetsregisteret / Regnskapsregisteret"}],
                    session_id=payload.session_id,
                    request_id=request_id,
                )
            else:
                lines = []
                for r in results:
                    rev_str = format_amount(r.get("revenue"), r.get("currency")) if r.get("revenue") else "No financial data"
                    lines.append(f"• {r['name']} ({r['org_number']}) — {r.get('category_name', 'Unknown')} — Revenue: {rev_str}")
                raw_answer = f"Found {len(results)} matching companies:\n" + "\n".join(lines)
                actions = [{"label": f"Open {r['name']}", "type": "company", "org_number": r["org_number"]} for r in results[:3]]

                return _make_response(
                    intent="company_search",
                    answer=raw_answer,
                    data={"results": results},
                    actions=actions,
                    sources=[{"type": "Official BRREG", "reference": "Enhetsregisteret / Regnskapsregisteret"}],
                    session_id=payload.session_id,
                    request_id=request_id,
                )

    # General / methodology fallback
    top_row = query_leaderboard_rows(db, limit=1)
    leader_name = f"{top_row[0]['name']} ({format_amount(top_row[0]['revenue'], top_row[0]['currency'])})" if top_row else "Equinor ASA"
    default_text = (
        f"I am Norway Company AI, grounded directly in verified Brønnøysundregistrene data. "
        f"Currently, the #1 company by operating revenue is {leader_name}. "
        f"You can ask me to search companies, compare revenues, check employee counts, or view sector movers."
    )
    return _make_response(
        intent="general_query",
        answer=default_text,
        actions=[{"label": "Explore Leaderboard", "type": "navigation", "route": "/leaderboard"}],
        session_id=payload.session_id,
        request_id=request_id,
    )
