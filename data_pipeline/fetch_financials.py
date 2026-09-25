"""
Client for fetching annual financial accounts from Brønnøysundregistrene Regnskapsregisteret API.
"""
import urllib.request
import urllib.error
import json
import time
import logging
from typing import List, Dict, Any, Optional, Tuple

from .normalize import normalize_org_number
from .parse_financials import parse_all_financial_records, select_latest_reliable_record
from .validate import validate_financial_record

logger = logging.getLogger(__name__)

REGNSKAP_API_BASE = "https://data.brreg.no/regnskapsregisteret/regnskap"
DEFAULT_USER_AGENT = "NorwayCompanyLeaderboard/1.0 (Assessment Project; financial-fetcher)"


class RegnskapsregisteretFetcher:
    def __init__(self, delay_seconds: float = 0.15, max_retries: int = 3):
        self.delay_seconds = delay_seconds
        self.max_retries = max_retries

    def fetch_financial_accounts(self, org_nr: str) -> Tuple[List[Dict[str, Any]], Dict[str, Any]]:
        """
        Fetches all available financial account records for an organization number.
        Returns:
          (parsed_records_list, validation_summary_for_latest_record)
        """
        clean_org = normalize_org_number(org_nr)
        if not clean_org:
            return [], {
                "status": "error",
                "reason": "Invalid organization number",
                "quality_flags": ["INVALID_ORG_NUMBER"]
            }

        url = f"{REGNSKAP_API_BASE}/{clean_org}"
        req = urllib.request.Request(
            url,
            headers={
                "Accept": "application/json",
                "User-Agent": DEFAULT_USER_AGENT
            }
        )

        attempts = 0
        backoff = 0.5
        while attempts < self.max_retries:
            attempts += 1
            try:
                with urllib.request.urlopen(req, timeout=25) as resp:
                    if resp.status == 200:
                        raw_body = resp.read().decode("utf-8")
                        try:
                            data = json.loads(raw_body)
                            records = parse_all_financial_records(data)
                            latest = select_latest_reliable_record(records)
                            validation = validate_financial_record(latest, has_records=len(records) > 0)
                            return records, validation
                        except json.JSONDecodeError as jde:
                            return [], {
                                "status": "error",
                                "reason": f"Malformed JSON from Regnskapsregisteret: {jde}",
                                "quality_flags": ["MALFORMED_JSON"]
                            }

            except urllib.error.HTTPError as he:
                if he.code == 404:
                    # 404 means no accounts are registered/found for this entity in Regnskapsregisteret
                    return [], {
                        "status": "missing",
                        "reason": "No financial accounts registered in Regnskapsregisteret (HTTP 404).",
                        "quality_flags": ["NO_ACCOUNTS_FILED"]
                    }
                elif he.code in (429, 502, 503, 504):
                    logger.warning(f"HTTP {he.code} on {url}, retrying in {backoff}s (attempt {attempts}/{self.max_retries})...")
                    time.sleep(backoff)
                    backoff *= 2
                    continue
                else:
                    return [], {
                        "status": "error",
                        "reason": f"HTTP error {he.code}: {he.reason}",
                        "quality_flags": [f"HTTP_ERROR_{he.code}"]
                    }

            except (urllib.error.URLError, TimeoutError) as ue:
                logger.warning(f"Network error on {url}: {ue}, attempt {attempts}/{self.max_retries}")
                time.sleep(backoff)
                backoff *= 2
                continue
            except Exception as ex:
                return [], {
                    "status": "error",
                    "reason": f"Unexpected error: {ex}",
                    "quality_flags": ["UNEXPECTED_ERROR"]
                }

        return [], {
            "status": "error",
            "reason": f"Connection timed out or failed after {self.max_retries} retries.",
            "quality_flags": ["MAX_RETRIES_EXCEEDED"]
        }
