"""JSON document parser for company financial filings."""
from __future__ import annotations

import json
from typing import Any


def parse_json(content: bytes) -> list[dict[str, Any]]:
    """Parse JSON bytes supporting arrays or object wrappers with 'rows'/'data' keys."""
    value = json.loads(content.decode("utf-8-sig"))
    if isinstance(value, dict):
        value = value.get("rows", value.get("data", [value]))
    if not isinstance(value, list) or not all(isinstance(item, dict) for item in value):
        raise ValueError("JSON must contain an array of objects")
    return value
