"""Tests for health endpoint and secret isolation."""

from fastapi.testclient import TestClient


def test_health_endpoint_ok(client: TestClient) -> None:
    """Health endpoint returns connected status without exposing secrets."""
    response = client.get("/api/v1/health")

    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["database"] == "connected"
    assert payload["database_dialect"] == "sqlite"
    assert "gemini_api_key" not in payload
    assert "test-secret-must-never-leak" not in response.text
