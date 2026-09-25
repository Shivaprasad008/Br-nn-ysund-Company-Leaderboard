"""Focused tests for deterministic growth and the real upload lifecycle."""
from fastapi.testclient import TestClient

from backend.import_service import growth
from backend.main import app
from data_pipeline.database import init_db


def test_growth_handles_zero_baseline():
    assert growth([(2023, 0), (2024, 10)])["reason"] == "zero_baseline"
    assert growth([(2024, 10)])["reason"] == "insufficient_data"
    assert growth([(2023, 100), (2024, 150)])["value"] == 50.0


def test_upload_validate_confirm_and_growth(tmp_path, monkeypatch):
    db_path = tmp_path / "imports.db"
    init_db(str(db_path))
    monkeypatch.setenv("DATABASE_URL", str(db_path))
    with TestClient(app) as client:
        content = (
            "org_number,company_name,financial_year,revenue,operating_profit\n"
            "123456789,Test AS,2023,100,10\n"
            "123456789,Test AS,2024,150,20\n"
        ).encode()
        uploaded = client.post(
            "/api/imports/upload",
            files={"file": ("revenues.csv", content, "text/csv")},
        )
        assert uploaded.status_code == 201
        import_id = uploaded.json()["id"]
        assert client.post(f"/api/imports/{import_id}/validate").json()["valid_count"] == 2
        assert client.post(f"/api/imports/{import_id}/confirm").status_code == 200
        result = client.get("/api/companies/123456789/growth")
        assert result.status_code == 200
        assert result.json()["growth"]["value"] == 50.0


def test_upload_rejects_traversal_empty_and_duplicate_rows(tmp_path, monkeypatch):
    db_path = tmp_path / "imports.db"
    init_db(str(db_path))
    monkeypatch.setenv("DATABASE_URL", str(db_path))
    with TestClient(app) as client:
        empty = client.post(
            "/api/imports/upload",
            files={"file": ("empty.csv", b"org_number,name\n", "text/csv")},
        )
        assert empty.status_code == 422

        traversal = client.post(
            "/api/imports/upload",
            files={"file": ("../unsafe.csv", b"org_number,name\n123456789,Test\n", "text/csv")},
        )
        assert traversal.status_code == 400

        duplicate_csv = (
            "org_number,company_name,financial_year,revenue\n"
            "123456789,Test AS,2024,100\n"
            "123456789,Test AS,2024,100\n"
        ).encode()
        uploaded = client.post(
            "/api/imports/upload",
            files={"file": ("duplicates.csv", duplicate_csv, "text/csv")},
        )
        import_id = uploaded.json()["id"]
        validation = client.post(f"/api/imports/{import_id}/validate")
        assert validation.status_code == 200
        assert validation.json()["duplicate_count"] == 1
        assert client.post(f"/api/imports/{import_id}/confirm").status_code == 409


def test_dataset_comparison_and_ai_fallback(tmp_path, monkeypatch):
    db_path = tmp_path / "imports.db"
    init_db(str(db_path))
    monkeypatch.setenv("DATABASE_URL", str(db_path))
    with TestClient(app) as client:
        for filename, revenue in (("first.csv", "100"), ("second.csv", "150")):
            content = f"org_number,company_name,financial_year,revenue\n123456789,Test AS,2024,{revenue}\n".encode()
            assert client.post("/api/imports/upload", files={"file": (filename, content, "text/csv")}).status_code == 201
        imports = client.get("/api/imports").json()
        comparison = client.post("/api/datasets/compare", json={"left_import_id": imports[1]["id"], "right_import_id": imports[0]["id"]})
        assert comparison.status_code == 200
        assert comparison.json()["changed"][0]["differences"]["revenue"] == [100.0, 150.0]
        ai = client.post("/api/ai/analyze", json={"org_number": "123456789"})
        assert ai.status_code == 200
        assert ai.json()["available"] is False
