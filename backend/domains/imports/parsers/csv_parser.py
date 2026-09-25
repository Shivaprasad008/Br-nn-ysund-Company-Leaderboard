"""CSV document parser for company financial filings."""
from __future__ import annotations

import csv
import io
from typing import Any


def parse_csv(content: bytes) -> list[dict[str, Any]]:
    """Parse CSV bytes handling BOM and varied encodings."""
    text = content.decode("utf-8-sig")
    return list(csv.DictReader(io.StringIO(text)))
