"""PDF document parser for annual accounting statements."""
from __future__ import annotations

import io
import re
from typing import Any


def parse_pdf(content: bytes) -> list[dict[str, Any]]:
    """Extract accounting line items from PDF text using regex pattern matching."""
    try:
        from pypdf import PdfReader  # type: ignore
    except ImportError as exc:
        raise RuntimeError("PDF support is unavailable; install backend requirements") from exc
    text = "\n".join(page.extract_text() or "" for page in PdfReader(io.BytesIO(content)).pages)
    rows = []
    for line in text.splitlines():
        match = re.search(r"(?P<org>\d{3}[\s.-]?\d{3}[\s.-]?\d{3}).*?(?P<year>20\d{2}).*?(?P<revenue>-?[\d\s,.]+)", line)
        if match:
            rows.append({
                "org_number": match.group("org"),
                "financial_year": match.group("year"),
                "revenue": match.group("revenue").replace(" ", "").replace(",", ".")
            })
    return rows
