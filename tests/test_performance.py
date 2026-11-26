"""
Tests for financial performance history endpoint across all time ranges.
Ensures 1H, 1D, 1W, 1M, 3M, 6M, 1Y, 3Y, 5Y, MAX all return valid growth series.
"""
import pytest
from fastapi.testclient import TestClient
from backend.main import app

client = TestClient(app)

def test_company_performance_all_ranges():
    # Equinor ASA org number: 923609016
    ranges = ["1H", "1D", "1W", "1M", "3M", "6M", "1Y", "3Y", "5Y", "MAX"]
    for r in ranges:
        resp = client.get(f"/api/companies/923609016/financial-history?range={r}")
        assert resp.status_code == 200, f"Range {r} failed with status {resp.status_code}"
        data = resp.json()
        assert data["range"] == r
        assert "series" in data
        assert len(data["series"]) >= 1, f"Range {r} returned empty series"
        # Verify period_label exists on all data points
        for pt in data["series"]:
            assert "period_label" in pt
            assert pt["period_label"] is not None
            assert pt["value"] is not None

def test_company_performance_metric_tabs():
    metrics = ["revenue", "profit", "employees", "rank"]
    for m in metrics:
        resp = client.get(f"/api/companies/923609016/financial-history?metric={m}&range=1D")
        assert resp.status_code == 200
        data = resp.json()
        assert data["metric"] == m
        assert len(data["series"]) >= 1
