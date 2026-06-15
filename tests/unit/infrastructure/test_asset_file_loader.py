"""Tests for AssetFileLoader"""
from decimal import Decimal
from pathlib import Path

import pytest

from src.infrastructure.parsers.asset_file_loader import AssetFileLoader


@pytest.fixture
def sample_asset_dir(tmp_path):
    """Create a sample asset folder structure"""
    (tmp_path / "현금예금.md").write_text("""# 현금/예금

| 자산명 | 기관 | 가치(원) | 비고 |
|--------|------|----------|------|
| 토스 예금 | 토스뱅크 | 50000000 | 비상금 |
""", encoding="utf-8")
    (tmp_path / "부채").mkdir()
    (tmp_path / "부채" / "주택담보.md").write_text("""# 주택담보대출

| 부채명 | 기관 | 잔액(원) | 이자율(%) | 비고 |
|--------|------|----------|-----------|------|
| 대출 | 은행 | 100000000 | 3.0 | |
""", encoding="utf-8")
    return tmp_path


class TestAssetFileLoader:
    def test_loads_assets_and_liabilities(self, sample_asset_dir):
        loader = AssetFileLoader(base_path=str(sample_asset_dir))
        assets, liabilities, warnings = loader.load_all()
        assert len(assets) == 1
        assert assets[0].name == "토스 예금"
        assert len(liabilities) == 1
        assert liabilities[0].name == "대출"

    def test_missing_folder_returns_empty_with_warning(self, tmp_path):
        loader = AssetFileLoader(base_path=str(tmp_path / "nonexistent"))
        assets, liabilities, warnings = loader.load_all()
        assert assets == []
        assert liabilities == []
        assert any("폴더" in w or "경로" in w for w in warnings)

    def test_partial_files_still_loads_present_ones(self, tmp_path):
        # Only one asset file, no liabilities
        (tmp_path / "주식펀드.md").write_text("""# 주식/펀드

| 자산명 | 기관 | 가치(원) | 비고 |
|--------|------|----------|------|
| ETF | 키움 | 20000000 | |
""", encoding="utf-8")
        loader = AssetFileLoader(base_path=str(tmp_path))
        assets, liabilities, warnings = loader.load_all()
        assert len(assets) == 1
        assert liabilities == []

    def test_handles_bom_encoded_file(self, tmp_path):
        content = """# 현금/예금

| 자산명 | 기관 | 가치(원) | 비고 |
|--------|------|----------|------|
| A | B | 1000 | |
"""
        (tmp_path / "현금예금.md").write_bytes(b"\xef\xbb\xbf" + content.encode("utf-8"))
        loader = AssetFileLoader(base_path=str(tmp_path))
        assets, liabilities, warnings = loader.load_all()
        assert len(assets) == 1
