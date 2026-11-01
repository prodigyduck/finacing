"""마크다운 테이블 writer 일반화 — 자산(4셀)·부채(5셀) 공용"""

from pathlib import Path

from src.infrastructure.parsers.markdown_table_writer import (
    ASSET_HEADER,
    LIABILITY_HEADER,
    LiabilityRow,
    TableRow,
    delete_row,
    upsert_rows,
)

ASSET_FIXTURE = """# 주식/펀드

| 자산명 | 기관 | 가치(원) | 비고 |
|--------|------|----------|------|
| 키움 계좌 | 키움증권 | 200000000 | ETF 중심 |
"""

LIABILITY_FIXTURE = """# 주택담보대출

| 부채명 | 기관 | 잔액(원) | 이자율(%) | 비고 |
|--------|------|----------|-----------|------|
| 기존 대출 | 우리은행 | 100000000 | 2.85 | |
"""


def test_upsert_updates_existing_row_and_preserves_others(tmp_path):
    f = tmp_path / "주식펀드.md"
    f.write_text(ASSET_FIXTURE, encoding="utf-8")

    written = upsert_rows(f, [TableRow(name="키움 계좌", institution="키움증권", value=250000000, note="ETF 중심")], ASSET_HEADER)

    assert written == 1
    text = f.read_text(encoding="utf-8")
    assert "| 키움 계좌 | 키움증권 | 250000000 | ETF 중심 |" in text
    assert "# 주식/펀드" in text  # 문서 보존


def test_upsert_appends_new_row(tmp_path):
    f = tmp_path / "주식펀드.md"
    f.write_text(ASSET_FIXTURE, encoding="utf-8")

    upsert_rows(f, [TableRow(name="ISA", institution="미래에셋", value=30000000, note="적립식")], ASSET_HEADER)

    text = f.read_text(encoding="utf-8")
    assert text.index("키움 계좌") < text.index("| ISA | 미래에셋 | 30000000 | 적립식 |")


def test_upsert_creates_table_in_empty_file(tmp_path):
    f = tmp_path / "채권.md"
    f.write_text("# 채권\n", encoding="utf-8")

    written = upsert_rows(f, [TableRow(name="국고채", institution="-", value=10000000)], ASSET_HEADER)

    assert written == 1
    assert "| 국고채 | - | 10000000 |  |" in f.read_text(encoding="utf-8")


def test_upsert_liability_row_with_interest_rate(tmp_path):
    f = tmp_path / "주택담보.md"
    f.write_text(LIABILITY_FIXTURE, encoding="utf-8")

    written = upsert_rows(
        f,
        [LiabilityRow(name="기존 대출", institution="우리은행", value=90000000, note="", interest_rate="3.1")],
        LIABILITY_HEADER,
    )

    assert written == 1
    text = f.read_text(encoding="utf-8")
    assert "| 기존 대출 | 우리은행 | 90000000 | 3.1 |  |" in text


def test_delete_row_returns_true_and_removes_line(tmp_path):
    f = tmp_path / "주식펀드.md"
    f.write_text(ASSET_FIXTURE, encoding="utf-8")

    assert delete_row(f, "키움 계좌") is True
    text = f.read_text(encoding="utf-8")
    assert "키움" not in text
    assert "| 자산명 |" in text  # 헤더 잔존


def test_delete_missing_row_returns_false(tmp_path):
    f = tmp_path / "주식펀드.md"
    f.write_text(ASSET_FIXTURE, encoding="utf-8")

    assert delete_row(f, "없는 자산") is False


def test_delete_last_row_keeps_table_header(tmp_path):
    f = tmp_path / "주식펀드.md"
    f.write_text(ASSET_FIXTURE, encoding="utf-8")

    delete_row(f, "키움 계좌")

    text = f.read_text(encoding="utf-8")
    assert "| 자산명 | 기관 | 가치(원) | 비고 |" in text
