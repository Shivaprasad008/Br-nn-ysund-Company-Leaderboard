"""
Integration tests for FastAPI endpoints.
"""
import pytest
from fastapi.testclient import TestClient
from backend.main import app

client = TestClient(app)


def test_health_check():
    resp = client.get("/api/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "healthy"


def test_methodology():
    resp = client.get("/api/methodology")
    assert resp.status_code == 200
    data = resp.json()
    assert "enhetsregisteret" in data["sources"]
    assert "regnskapsregisteret" in data["sources"]


def test_leaderboard():
    resp = client.get("/api/leaderboard?page=1&page_size=10")
    assert resp.status_code == 200
    data = resp.json()
    assert "total_count" in data
    assert "items" in data
    assert isinstance(data["items"], list)


def test_categories():
    resp = client.get("/api/categories")
    assert resp.status_code == 200
    data = resp.json()
    assert isinstance(data, list)
    assert len(data) >= 7


def test_stats_summary():
    resp = client.get("/api/stats/summary")
    assert resp.status_code == 200
    data = resp.json()
    assert "total_companies" in data
    assert "total_revenue_nok" in data


def test_search():
    resp = client.get("/api/search?q=equinor")
    assert resp.status_code == 200
    data = resp.json()
    assert isinstance(data, list)
