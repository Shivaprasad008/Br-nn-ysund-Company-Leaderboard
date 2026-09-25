"""Parser dispatcher for uploaded files based on file extension."""
from __future__ import annotations

from typing import Any
from backend.domains.imports.parsers.csv_parser import parse_csv
from backend.domains.imports.parsers.json_parser import parse_json
from backend.domains.imports.parsers.excel_parser import parse_excel
from backend.domains.imports.parsers.pdf_parser import parse_pdf


def parse_document_bytes(filename: str, content: bytes) -> list[dict[str, Any]]:
    """Dispatches raw file bytes to appropriate dedicated format parser."""
    ext = filename.lower().rsplit(".", 1)[-1] if "." in filename else ""
    if ext == "csv":
        return parse_csv(content)
    if ext == "json":
        return parse_json(content)
    if ext in {"xlsx", "xls"}:
        return parse_excel(content)
    if ext == "pdf":
        return parse_pdf(content)
    raise ValueError(f"Unsupported file extension: .{ext}")


__all__ = [
    "parse_document_bytes",
    "parse_csv",
    "parse_json",
    "parse_excel",
    "parse_pdf",
]
