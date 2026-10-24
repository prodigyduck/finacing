"""기타자산.md 예상 자산 upsert — 상여계산기(sallary) 연동"""

from pathlib import Path

from src.infrastructure.parsers.asset_file_loader import AssetFileLoader
from src.infrastructure.parsers.expected_asset_writer import (
    ExpectedAssetRow,
    upsert_expected_assets,
)

FIXTURE = """# 기타 자산

| 자산명 | 기관 | 가치(원) | 비고 |
|--------|------|----------|------|
| 금 | - | 10000000 | 실물 금 |
| 삼성 DS 상여금 (2026 귀속 예상) | - | 512940069 | 세후 실수령 추정 (구값) |
"""


def _write_fixture(tmp_path: Path) -> Path:
    (tmp_path / "기타자산.md").write_text(FIXTURE, encoding="utf-8")
    return tmp_path


def test_upsert_updates_existing_row_and_preserves_others(tmp_path):
    asset_dir = _write_fixture(tmp_path)

    written = upsert_expected_assets(
        asset_dir,
        [
            ExpectedAssetRow(
                name="삼성 DS 상여금 (2026 귀속 예상)",
                value=600000000,
                note="세후 실수령 추정 · 연봉 1.44억·배율 1.2 (신값)",
            )
        ],
    )

    assert written == 1
    assets, _, _ = AssetFileLoader(base_path=str(asset_dir)).load_all()
    by_name = {a.name: a for a in assets}
    assert by_name["금"].value == 10000000  # 미대상 행 보존
    assert by_name["삼성 DS 상여금 (2026 귀속 예상)"].value == 600000000
    assert "신값" in by_name["삼성 DS 상여금 (2026 귀속 예상)"].description


def test_upsert_appends_new_row_after_table(tmp_path):
    asset_dir = _write_fixture(tmp_path)

    upsert_expected_assets(
        asset_dir,
        [ExpectedAssetRow(name="PSU 자사주 (2025 약정)", value=58873674, note="세후 추정 · 600주(2.0배)")],
    )

    assets, _, _ = AssetFileLoader(base_path=str(asset_dir)).load_all()
    psu = next(a for a in assets if a.name == "PSU 자사주 (2025 약정)")
    assert psu.value == 58873674
    assert len(assets) == 3


def test_upsert_empty_file_creates_table(tmp_path):
    (tmp_path / "기타자산.md").write_text("# 기타 자산\n", encoding="utf-8")

    written = upsert_expected_assets(
        tmp_path, [ExpectedAssetRow(name="신규 예상 자산", value=1000)]
    )

    assert written == 1
    assets, _, _ = AssetFileLoader(base_path=str(tmp_path)).load_all()
    assert [a.value for a in assets] == [1000]
