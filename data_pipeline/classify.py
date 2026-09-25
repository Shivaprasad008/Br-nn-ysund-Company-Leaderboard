"""
Classification engine: maps NACE codes to business categories based on config/category_config.json.
"""
import json
import os
from typing import Dict, Any, List, Optional

CONFIG_PATH = os.path.join(os.path.dirname(os.path.dirname(__file__)), "config", "category_config.json")


class CategoryClassifier:
    def __init__(self, config_file: Optional[str] = None):
        cfg_path = config_file or CONFIG_PATH
        with open(cfg_path, "r", encoding="utf-8") as f:
            self.config = json.load(f)
        self.categories: List[Dict[str, Any]] = self.config.get("categories", [])
        self.fallback: Dict[str, Any] = self.config.get("fallback_category", {
            "id": "other",
            "name": "Other Services",
            "slug": "other"
        })

    def classify_nace(self, nace_code: Optional[str]) -> Dict[str, str]:
        """
        Takes a NACE code (e.g. '62.010', '69.100', '41.200') and matches it to a category.
        Returns a dict with category_id and category_name.
        """
        if not nace_code:
            return {"category_id": self.fallback["id"], "category_name": self.fallback["name"]}

        clean_code = str(nace_code).strip()

        # Check each category's prefixes
        for cat in self.categories:
            for prefix in cat.get("nace_prefixes", []):
                # match if clean_code starts with prefix (e.g. '62' matches '62.010' or '62.200')
                if clean_code.startswith(prefix):
                    return {
                        "category_id": cat["id"],
                        "category_name": cat["name"]
                    }

        return {"category_id": self.fallback["id"], "category_name": self.fallback["name"]}

    def get_all_categories(self) -> List[Dict[str, Any]]:
        """Returns the list of categories including the fallback."""
        cats = list(self.categories)
        if not any(c["id"] == self.fallback["id"] for c in cats):
            cats.append(self.fallback)
        return cats

    def get_category_by_id(self, cat_id: str) -> Optional[Dict[str, Any]]:
        """Returns category metadata by its ID or slug."""
        for cat in self.categories:
            if cat["id"] == cat_id or cat.get("slug") == cat_id:
                return cat
        if self.fallback["id"] == cat_id or self.fallback.get("slug") == cat_id:
            return self.fallback
        return None
