"""변동 이력 스냅샷 — 투자/자산/이력.jsonl append/read"""

import json
from pathlib import Path

from src.infrastructure.parsers.snapshot_history import append_snapshot, read_history

FIXTURE = """# 주식/펀드

| 자산명 | 기관 | 가치(원) | 비고 |
|--------|------|----------|------|
| 키움 계좌 | 키움증권 | 200000000 | ETF 중심 |
"""


def test_append_creates_and_reads(tmp_path):
    (tmp_path / "주식펀드.md").write_text(FIXTURE, encoding="utf-8")

    snap = append_snapshot(tmp_path, trigger="주식펀드")

    assert snap["totalAssets"] == 200000000
    assert snap["netWorth"] == 200000000
    assert snap["trigger"] == "주식펀드"
    assert "date" in snap

    history = read_history(tmp_path)
    assert len(history) == 1
    assert history[0]["totalAssets"] == 200000000


def test_append_accumulates(tmp_path):
    (tmp_path / "주식펀드.md").write_text(FIXTURE, encoding="utf-8")
    append_snapshot(tmp_path, trigger="주식펀드")

    (tmp_path / "현금예금.md").write_text(
        "# 현금/예금\n\n| 자산명 | 기관 | 가치(원) | 비고 |\n|---|---|---|---|\n| 입출금 | - | 1000 | |\n",
        encoding="utf-8",
    )
    append_snapshot(tmp_path, trigger="현금예금")

    history = read_history(tmp_path)
    assert len(history) == 2
    assert history[1]["totalAssets"] == 200001000


def test_read_history_limit(tmp_path):
    (tmp_path / "이력.jsonl").write_text(
        "\n".join(json.dumps({"i": i}) for i in range(10)) + "\n", encoding="utf-8"
    )

    assert len(read_history(tmp_path, limit=3)) == 3
    assert read_history(tmp_path, limit=3)[0]["i"] == 7  # 최근 것


def test_read_history_missing_file(tmp_path):
    assert read_history(tmp_path) == []
