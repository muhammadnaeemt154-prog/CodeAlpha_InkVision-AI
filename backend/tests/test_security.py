from __future__ import annotations

from dataclasses import replace

from fastapi.testclient import TestClient

from backend.config import Settings
from backend.main import create_app


def test_security_headers_and_cors() -> None:
    settings = Settings.from_environment()
    app = create_app(settings=settings)
    with TestClient(app) as client:
        response = client.get(
            "/api/health",
            headers={"Origin": "http://127.0.0.1:5173"},
        )
        assert response.status_code == 200
        assert response.headers["x-content-type-options"] == "nosniff"
        assert response.headers["x-frame-options"] == "DENY"
        assert response.headers["referrer-policy"] == "no-referrer"
        assert "camera=()" in response.headers["permissions-policy"]
        assert "default-src 'none'" in response.headers["content-security-policy"]
        assert response.headers["cache-control"] == "no-store"
        assert response.headers["access-control-allow-origin"] == (
            "http://127.0.0.1:5173"
        )

        docs_response = client.get("/docs")
        assert docs_response.status_code == 200
        assert "content-security-policy" not in docs_response.headers


def test_configurable_rate_limit() -> None:
    settings = replace(
        Settings.from_environment(),
        rate_limit_enabled=True,
        rate_limit_requests=1,
        rate_limit_window_seconds=60,
    )
    app = create_app(settings=settings)
    with TestClient(app) as client:
        first = client.post("/api/predict")
        second = client.post("/api/predict")

    assert first.status_code == 422
    assert second.status_code == 429
    assert second.json()["error"]["code"] == "rate_limited"
    assert int(second.headers["retry-after"]) >= 1
    assert second.headers["x-content-type-options"] == "nosniff"
    assert "default-src 'none'" in second.headers["content-security-policy"]


def test_hsts_is_only_added_for_production_https() -> None:
    settings = replace(
        Settings.from_environment(),
        environment="production",
    )
    app = create_app(settings=settings)
    with TestClient(app, base_url="https://testserver") as client:
        response = client.get("/api/health")

    assert response.status_code == 200
    assert response.headers["strict-transport-security"].startswith(
        "max-age=31536000"
    )
