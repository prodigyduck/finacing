from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

from src.presentation.app import app
from tests.conftest import FakeObsidianParser


@pytest.fixture
def client(fake_parser: FakeObsidianParser):
    with patch("src.presentation.app.parser", fake_parser):
        with patch("src.presentation.app.analyze_use_case"):
            yield TestClient(app)


@pytest.fixture
def client_with_raw(fake_parser_with_raw: FakeObsidianParser):
    with patch("src.presentation.app.parser", fake_parser_with_raw):
        yield TestClient(app), fake_parser_with_raw


class TestHealthEndpoint:
    def test_health_returns_ok(self, client):
        resp = client.get("/health")
        assert resp.status_code == 200
        data = resp.json()
        assert data["status"] == "healthy"
        assert "timestamp" in data


class TestRootEndpoint:
    def test_root_returns_info(self, client, tmp_path):
        with patch("src.presentation.app.DIST_DIR", tmp_path / "nonexistent"):
            resp = client.get("/")
        assert resp.status_code == 200
        data = resp.json()
        assert data["version"] == "2.0.0"
        assert "Financing" in data["message"]


class TestHistoryEndpoint:
    def test_get_history_success(self, client, fake_parser):
        resp = client.get("/api/v1/history")
        assert resp.status_code == 200
        assert fake_parser.pull_called >= 1
        assert fake_parser.parse_called == 1

    def test_get_history_with_year(self, client, fake_parser):
        resp = client.get("/api/v1/history?year=2026")
        assert resp.status_code == 200

    def test_get_history_file_not_found(self, client):
        empty_parser = FakeObsidianParser(history=None)
        with patch("src.presentation.app.parser", empty_parser):
            resp = client.get("/api/v1/history")
        assert resp.status_code == 404

    def test_history_response_structure(self, client, fake_parser):
        from src.application.use_cases.analyze_history import AnalyzeHistory

        with patch("src.presentation.app.analyze_use_case", AnalyzeHistory()):
            resp = client.get("/api/v1/history")
        data = resp.json()
        assert "records" in data
        assert "latest" in data
        assert "earliest" in data
        assert "total_change" in data
        assert "return_rate" in data
        assert "record_count" in data
        assert "projections" in data

    def test_history_records_count(self, client, fake_parser):
        from src.application.use_cases.analyze_history import AnalyzeHistory

        with patch("src.presentation.app.analyze_use_case", AnalyzeHistory()):
            resp = client.get("/api/v1/history")
        data = resp.json()
        assert data["record_count"] == 6
        assert len(data["records"]) == 6

    def test_history_has_projections(self, client, fake_parser):
        from src.application.use_cases.analyze_history import AnalyzeHistory

        with patch("src.presentation.app.analyze_use_case", AnalyzeHistory()):
            resp = client.get("/api/v1/history")
        data = resp.json()
        assert len(data["projections"]) == 3
        assert all("months" in p for p in data["projections"])
        assert all("date" in p for p in data["projections"])
        assert all("amount" in p for p in data["projections"])


class TestSyncEndpoint:
    def test_sync_success(self, client, fake_parser):
        resp = client.post("/api/v1/sync")
        assert resp.status_code == 200
        data = resp.json()
        assert data["status"] == "synced"

    def test_sync_calls_pull(self, client, fake_parser):
        client.post("/api/v1/sync")
        assert fake_parser.pull_called == 1


class TestRawDataEndpoints:
    def test_get_raw_data(self, client_with_raw):
        client, parser = client_with_raw
        resp = client.get("/api/v1/raw-data")
        assert resp.status_code == 200
        data = resp.json()
        assert data["year"] == 2026
        assert len(data["records"]) == 2

    def test_get_raw_data_not_found(self, client):
        empty_parser = FakeObsidianParser(raw_data=None)
        with patch("src.presentation.app.parser", empty_parser):
            resp = client.get("/api/v1/raw-data")
        assert resp.status_code == 404

    def test_put_raw_data(self, client_with_raw):
        client, parser = client_with_raw
        payload = {
            "year": 2026,
            "frontmatter": "---\ntags:\n---\n",
            "records": [
                {"month": 1, "day": 13, "amount": "4.40"},
                {"month": 1, "day": 20, "amount": "4.55"},
            ],
        }
        resp = client.put(
            "/api/v1/raw-data?commit=true",
            json=payload,
            headers={"x-api-key": "local-dev-only"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["status"] == "saved"
        assert data["record_count"] == 2
        assert parser.write_raw_called == 1
        assert parser.commit_called == 1

    def test_put_raw_data_without_commit(self, client_with_raw):
        client, parser = client_with_raw
        payload = {
            "year": 2026,
            "frontmatter": "",
            "records": [{"month": 1, "day": 13, "amount": "4.40"}],
        }
        resp = client.put(
            "/api/v1/raw-data?commit=false",
            json=payload,
            headers={"x-api-key": "local-dev-only"},
        )
        assert resp.status_code == 200
        assert parser.commit_called == 0

    def test_put_raw_data_invalid_month(self, client_with_raw):
        client, _ = client_with_raw
        payload = {
            "year": 2026,
            "frontmatter": "",
            "records": [{"month": 13, "day": 1, "amount": "4.40"}],
        }
        resp = client.put("/api/v1/raw-data", json=payload)
        assert resp.status_code == 422

    def test_put_raw_data_invalid_amount(self, client_with_raw):
        client, _ = client_with_raw
        payload = {
            "year": 2026,
            "frontmatter": "",
            "records": [{"month": 1, "day": 13, "amount": "not_a_number"}],
        }
        resp = client.put("/api/v1/raw-data", json=payload)
        assert resp.status_code == 422


class TestExpectedAssetsEndpoint:
    def test_post_upserts_gita_file(self, client, tmp_path, monkeypatch):
        monkeypatch.setenv("OBSIDIAN_ASSET_PATH", str(tmp_path))
        # VAULT_PATH도 반드시 격리 — 기본값(실제 볼트)을 그대로 두면 테스트가 실제 저장소에 커밋한다
        monkeypatch.setenv("VAULT_PATH", str(tmp_path / "vault-isolated"))
        monkeypatch.setenv("VAULT_PUSH_ENABLED", "false")
        (tmp_path / "기타자산.md").write_text(
            "# 기타 자산\n\n| 자산명 | 기관 | 가치(원) | 비고 |\n"
            "|--------|------|----------|------|\n"
            "| 금 | - | 10000000 | 실물 금 |\n",
            encoding="utf-8",
        )

        resp = client.post(
            "/api/v1/expected-assets",
            json={
                "items": [
                    {
                        "name": "삼성 DS 상여금 (2026 귀속 예상)",
                        "value": 512940069,
                        "note": "세후 실수령 추정",
                    }
                ]
            },
            headers={"x-api-key": "local-dev-only"},
        )

        assert resp.status_code == 200
        body = resp.json()
        assert body["written"] == 1
        assert "git" in body  # git 결과는 파일 쓰기와 무관하게 병기
        written = (tmp_path / "기타자산.md").read_text(encoding="utf-8")
        assert "| 금 | - | 10000000 | 실물 금 |" in written
        assert "| 삼성 DS 상여금 (2026 귀속 예상) | - | 512940069 | 세후 실수령 추정 |" in written

    def test_post_rejects_bad_api_key(self, client, tmp_path, monkeypatch):
        monkeypatch.setenv("OBSIDIAN_ASSET_PATH", str(tmp_path))
        resp = client.post(
            "/api/v1/expected-assets",
            json={"items": []},
            headers={"x-api-key": "wrong"},
        )
        assert resp.status_code == 403


class TestAssetRowCrudEndpoints:
    """PUT/DELETE /api/v1/assets/{file_key} + history + sync — tmp 볼트로 검증"""

    @pytest.fixture
    def vault_env(self, tmp_path, monkeypatch):
        import subprocess
        vault = tmp_path / "vault"
        vault.mkdir()
        for args in (["init", "-b", "main"], ["config", "user.email", "t@local"],
                     ["config", "user.name", "t"], ["commit", "--allow-empty", "-m", "init"]):
            subprocess.run(["git", "-C", str(vault), *args], check=True, capture_output=True)
        remote = tmp_path / "remote.git"
        subprocess.run(["git", "init", "--bare", "-b", "main", str(remote)], check=True, capture_output=True)
        subprocess.run(["git", "-C", str(vault), "remote", "add", "origin", str(remote)], check=True, capture_output=True)
        subprocess.run(["git", "-C", str(vault), "push", "-u", "origin", "main"], check=True, capture_output=True)
        # 프로덕션 레이아웃 동일 구조: VAULT_PATH=볼트 루트, OBSIDIAN_ASSET_PATH=투자/자산
        asset_dir = vault / "투자" / "자산"
        asset_dir.mkdir(parents=True)
        monkeypatch.setenv("OBSIDIAN_ASSET_PATH", str(asset_dir))
        monkeypatch.setenv("VAULT_PATH", str(vault))
        return asset_dir

    def test_put_upserts_rows_and_commits(self, client, vault_env):
        resp = client.put(
            "/api/v1/assets/주식펀드",
            json={"rows": [
                {"name": "키움 계좌", "institution": "키움증권", "value": 200000000, "note": "ETF 중심"},
                {"name": "ISA", "institution": "미래에셋", "value": 30000000},
            ]},
            headers={"x-api-key": "local-dev-only"},
        )
        assert resp.status_code == 200
        body = resp.json()
        assert body["written"] == 2
        assert body["git"]["ok"] is True
        assert body["git"]["committed"] is True
        text = (vault_env / "주식펀드.md").read_text(encoding="utf-8")
        assert "| 키움 계좌 | 키움증권 | 200000000 | ETF 중심 |" in text

    def test_put_liability_row_with_interest_rate(self, client, vault_env):
        resp = client.put(
            "/api/v1/assets/신용대출",
            json={"rows": [{"name": "신용대출", "institution": "국민은행", "value": 50000000, "interest_rate": "3.2"}]},
            headers={"x-api-key": "local-dev-only"},
        )
        assert resp.status_code == 200
        text = (vault_env / "부채" / "신용대출.md").read_text(encoding="utf-8")
        assert "| 신용대출 | 국민은행 | 50000000 | 3.2 |  |" in text

    def test_put_unknown_file_key_422(self, client, vault_env):
        resp = client.put(
            "/api/v1/assets/없는키",
            json={"rows": []},
            headers={"x-api-key": "local-dev-only"},
        )
        assert resp.status_code == 422

    def test_delete_row(self, client, vault_env):
        client.put(
            "/api/v1/assets/주식펀드",
            json={"rows": [{"name": "키움 계좌", "value": 100}]},
            headers={"x-api-key": "local-dev-only"},
        )
        resp = client.delete(
            "/api/v1/assets/주식펀드?name=키움 계좌",
            headers={"x-api-key": "local-dev-only"},
        )
        assert resp.status_code == 200
        assert resp.json()["deleted"] is True
        assert "키움" not in (vault_env / "주식펀드.md").read_text(encoding="utf-8")

    def test_history_records_mutations(self, client, vault_env):
        client.put(
            "/api/v1/assets/주식펀드",
            json={"rows": [{"name": "키움 계좌", "value": 200000000}]},
            headers={"x-api-key": "local-dev-only"},
        )
        resp = client.get("/api/v1/assets/history")
        assert resp.status_code == 200
        history = resp.json()
        assert len(history) == 1
        assert history[0]["trigger"] == "주식펀드"
        assert history[0]["totalAssets"] == 200000000

    def test_expected_assets_uses_same_pipeline(self, client, vault_env):
        """기존 sallary 연동 엔드포인트도 이력·git 파이프라인 공유"""
        resp = client.post(
            "/api/v1/expected-assets",
            json={"items": [{"name": "삼성 DS 상여금 (2026 귀속 예상)", "value": 512940069}]},
            headers={"x-api-key": "local-dev-only"},
        )
        assert resp.status_code == 200
        body = resp.json()
        assert body["written"] == 1
        assert body["git"]["ok"] is True

    def test_concurrent_puts_serialize(self, vault_env):
        """동시 2요청 — asyncio.Lock 직렬화로 파일·이력 정합성 유지"""
        import asyncio
        import httpx
        from src.presentation.app import app as fastapi_app

        async def run():
            transport = httpx.ASGITransport(app=fastapi_app)
            headers = {"x-api-key": "local-dev-only"}
            async with httpx.AsyncClient(transport=transport, base_url="http://test") as c:
                await asyncio.gather(
                    c.put("/api/v1/assets/주식펀드", json={"rows": [{"name": "A", "value": 1}]}, headers=headers),
                    c.put("/api/v1/assets/기타자산", json={"rows": [{"name": "B", "value": 2}]}, headers=headers),
                )
                hist = await c.get("/api/v1/assets/history")
                return hist.json()

        history = asyncio.run(run())
        assert len(history) == 2  # 두 변형 모두 이력에 정확히 1행씩
