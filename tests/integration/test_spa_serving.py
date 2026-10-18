"""프로덕션 정적 서빙 테스트 — 백엔드가 빌드된 프론트엔드를 SPA 폴백과 함께 서빙한다."""

from __future__ import annotations

from fastapi.testclient import TestClient

from src.presentation import app as app_module


def test_root_serves_built_frontend(monkeypatch, tmp_path):
    (tmp_path / "index.html").write_text("<html><div id='app'></div></html>", encoding="utf-8")
    monkeypatch.setattr(app_module, "DIST_DIR", tmp_path)
    client = TestClient(app_module.app)
    r = client.get("/")
    assert r.status_code == 200
    assert "<div id='app'>" in r.text


def test_spa_deep_link_falls_back_to_index(monkeypatch, tmp_path):
    (tmp_path / "index.html").write_text("<html>spa</html>", encoding="utf-8")
    monkeypatch.setattr(app_module, "DIST_DIR", tmp_path)
    client = TestClient(app_module.app)
    assert client.get("/dashboard").status_code == 200
    # API 경로는 인덱스 폴백을 하지 않는다
    assert client.get("/api/v1/nope").status_code == 404


def test_root_falls_back_to_json_without_dist(monkeypatch, tmp_path):
    monkeypatch.setattr(app_module, "DIST_DIR", tmp_path / "nope")
    client = TestClient(app_module.app)
    r = client.get("/")
    assert r.status_code == 200
    assert r.json()["message"] == "Financing API"
