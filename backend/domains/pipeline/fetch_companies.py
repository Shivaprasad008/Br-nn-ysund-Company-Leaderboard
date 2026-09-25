"""
Client for fetching Norwegian company metadata from Brønnøysundregistrene Enhetsregisteret API.
"""
import urllib.request
import urllib.error
import urllib.parse
import json
import time
import logging
from typing import List, Dict, Any, Optional

from .normalize import normalize_org_number, clean_company_name, normalize_search_text
from .classify import CategoryClassifier

logger = logging.getLogger(__name__)

ENHETER_API_BASE = "https://data.brreg.no/enhetsregisteret/api/enheter"
DEFAULT_USER_AGENT = "NorwayCompanyLeaderboard/1.0 (Assessment Project; data-fetcher)"


class EnhetsregisteretFetcher:
    def __init__(self, classifier: Optional[CategoryClassifier] = None, delay_seconds: float = 0.15):
        self.classifier = classifier or CategoryClassifier()
        self.delay_seconds = delay_seconds

    def _get_json(self, url: str) -> Optional[Dict[str, Any]]:
        req = urllib.request.Request(
            url,
            headers={
                "Accept": "application/json",
                "User-Agent": DEFAULT_USER_AGENT
            }
        )
        try:
            with urllib.request.urlopen(req, timeout=25) as resp:
                if resp.status == 200:
                    raw = resp.read().decode("utf-8")
                    return json.loads(raw)
        except urllib.error.HTTPError as e:
            logger.warning(f"HTTP error {e.code} for URL {url}")
        except Exception as e:
            logger.error(f"Error fetching URL {url}: {e}")
        return None

    def fetch_company_by_org(self, org_nr: str) -> Optional[Dict[str, Any]]:
        """Fetches single company metadata by 9-digit org number."""
        clean_org = normalize_org_number(org_nr)
        if not clean_org:
            return None

        url = f"{ENHETER_API_BASE}/{clean_org}"
        raw = self._get_json(url)
        if not raw:
            return None
        return self._transform_company(raw)

    def fetch_companies_by_nace(
        self,
        nace_prefix: str,
        max_records: int = 50,
        org_form: str = "AS",
        min_employees: Optional[int] = None
    ) -> List[Dict[str, Any]]:
        """
        Fetches companies for a given NACE prefix (e.g. '62.100', '70.200', '41.000').
        Paginates until max_records is reached or no more results.
        """
        results = []
        page = 0
        page_size = min(max_records, 100)

        while len(results) < max_records:
            params = {
                "naeringskode": nace_prefix,
                "size": page_size,
                "page": page,
                "konkurs": "false"  # Prefer active entities
            }
            if org_form:
                params["organisasjonsform"] = org_form
            if min_employees is not None:
                params["fraAntallAnsatte"] = str(min_employees)

            query_str = urllib.parse.urlencode(params)
            url = f"{ENHETER_API_BASE}?{query_str}"
            data = self._get_json(url)
            if not data:
                break

            embedded = data.get("_embedded", {})
            enheter = embedded.get("enheter", [])
            if not enheter:
                break

            for item in enheter:
                transformed = self._transform_company(item)
                if transformed:
                    results.append(transformed)
                    if len(results) >= max_records:
                        break

            page_info = data.get("page", {})
            total_pages = page_info.get("totalPages", 1)
            page += 1
            if page >= total_pages:
                break

            time.sleep(self.delay_seconds)

        return results

    def _transform_company(self, raw: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        """Transforms raw API item into standardized schema."""
        org_nr = normalize_org_number(raw.get("organisasjonsnummer"))
        if not org_nr:
            return None

        name = clean_company_name(raw.get("navn"))
        name_normalized = normalize_search_text(name)

        org_form = raw.get("organisasjonsform") or {}
        org_form_code = org_form.get("kode")
        org_form_name = org_form.get("beskrivelse")

        nace_obj = raw.get("naeringskode1") or {}
        nace_code = nace_obj.get("kode")
        nace_desc = nace_obj.get("beskrivelse")

        # Classify into category
        cat_info = self.classifier.classify_nace(nace_code)

        # Address & location
        forretningsadr = raw.get("forretningsadresse") or raw.get("postadresse") or {}
        adresse_lines = forretningsadr.get("adresse") or []
        address_str = ", ".join(adresse_lines) if isinstance(adresse_lines, list) else str(adresse_lines)
        postal_code = forretningsadr.get("postnummer")
        city = forretningsadr.get("poststed")
        municipality = forretningsadr.get("kommune")
        municipality_nr = forretningsadr.get("kommunenummer")
        county = forretningsadr.get("fylke")

        reg_date = raw.get("registreringsdatoEnhetsregisteret")
        is_liq = 1 if raw.get("underAvvikling", False) else 0
        is_bankrupt = 1 if raw.get("konkurs", False) else 0
        employees = raw.get("antallAnsatte", 0)
        mva = 1 if raw.get("registrertIMvaregisteret", False) else 0
        last_year = raw.get("sisteInnsendteAarsregnskap")
        try:
            last_year = int(last_year) if last_year else None
        except (ValueError, TypeError):
            last_year = None

        website = raw.get("hjemmeside")

        return {
            "org_number": org_nr,
            "name": name,
            "name_normalized": name_normalized,
            "org_form_code": org_form_code,
            "org_form_name": org_form_name,
            "nace_code": nace_code,
            "nace_description": nace_desc,
            "category_id": cat_info["category_id"],
            "category_name": cat_info["category_name"],
            "address": address_str,
            "postal_code": postal_code,
            "city": city,
            "municipality": municipality,
            "municipality_number": municipality_nr,
            "county": county,
            "registration_date": reg_date,
            "is_in_liquidation": is_liq,
            "is_bankrupt": is_bankrupt,
            "employee_count": employees or 0,
            "registered_in_mva": mva,
            "last_submitted_annual_account_year": last_year,
            "website": website
        }
