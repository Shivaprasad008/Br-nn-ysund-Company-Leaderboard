"""Excel spreadsheet parser (.xlsx, .xls) for company financial filings."""
from __future__ import annotations

import io
from typing import Any


def parse_excel(content: bytes) -> list[dict[str, Any]]:
    """Parse spreadsheet bytes using pandas."""
    try:
        import pandas as pd  # type: ignore
    except ImportError as exc:
        raise RuntimeError("Spreadsheet support is unavailable; install backend requirements") from exc
    frame = pd.read_excel(io.BytesIO(content))
    return frame.where(frame.notna(), None).to_dict(orient="records")
