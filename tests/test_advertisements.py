import pytest
from fastapi.testclient import TestClient
from backend.main import app

client = TestClient(app)

def test_record_impression_known_ads():
    for ad_id in ["nordic-api", "tripletex-bridge", "profftracker", "nordic-vault"]:
        resp = client.post(f"/api/advertisements/{ad_id}/impression")
        assert resp.status_code == 200
        data = resp.json()
        assert data["status"] == "recorded"
        assert data["event"] == "impression"

def test_record_click_known_ads():
    resp = client.post("/api/advertisements/nordic-api/click")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "recorded"
    assert data["event"] == "click"

def test_record_impression_unknown_ad_graceful():
    resp = client.post("/api/advertisements/unknown-test-ad-12345/impression")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ignored"
    assert data["reason"] == "ad_not_found"
