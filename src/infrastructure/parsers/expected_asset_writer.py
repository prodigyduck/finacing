"""기타자산.md 예상 자산 upsert — 상여계산기(sallary) 등 외부 계산 결과 반영.

일반 writer(markdown_table_writer)의 기타자산.md 전용 얇은 래퍼.
공개 시그니처는 기존 그대로 유지한다.
"""

import logging
from dataclasses import dataclass
from pathlib import Path
from typing import List

from src.infrastructure.parsers.markdown_table_writer import ASSET_HEADER, TableRow, upsert_rows

logger = logging.getLogger(__name__)

EXPECTED_ASSET_FILENAME = "기타자산.md"


@dataclass
class ExpectedAssetRow:
    name: str
    value: int
    institution: str = "-"
    note: str = ""


def upsert_expected_assets(asset_dir: Path, rows: List[ExpectedAssetRow]) -> int:
    """기타자산.md 테이블에 rows를 이름 기준 upsert하고 기록된 행 수를 반환한다."""
    filepath = Path(asset_dir).expanduser() / EXPECTED_ASSET_FILENAME
    table_rows = [
        TableRow(name=r.name, institution=r.institution, value=r.value, note=r.note)
        for r in rows
    ]
    return upsert_rows(filepath, table_rows, ASSET_HEADER)
