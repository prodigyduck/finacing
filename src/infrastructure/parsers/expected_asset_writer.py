"""기타자산.md 예상 자산 upsert — 상여계산기(sallary) 등 외부 계산 결과 반영.

기존 자산 파일은 사용자가 직접 편집하는 Obsidian 마크다운이므로,
이 모듈은 이름이 일치하는 테이블 행만 갱신(upsert)하고 나머지 내용은 바이트 단위로 보존한다.
"""

import logging
from dataclasses import dataclass
from pathlib import Path
from typing import Optional

logger = logging.getLogger(__name__)

EXPECTED_ASSET_FILENAME = "기타자산.md"

_TABLE_HEADER = "| 자산명 | 기관 | 가치(원) | 비고 |"
_TABLE_SEPARATOR = "|--------|------|----------|------|"


@dataclass
class ExpectedAssetRow:
    name: str
    value: int
    institution: str = "-"
    note: str = ""


def _format_row(row: ExpectedAssetRow) -> str:
    return f"| {row.name} | {row.institution} | {row.value} | {row.note} |"


def _first_cell(line: str) -> Optional[str]:
    """마크다운 테이블 행이면 첫 셀(자산명)을, 아니면 None을 반환한다."""
    if not line.startswith("|"):
        return None
    cells = line.split("|")
    if len(cells) < 4:  # | name | institution | value | note | → 최소 6분할이지만 여유 있게
        return None
    return cells[1].strip()


def upsert_expected_assets(asset_dir: Path, rows: list[ExpectedAssetRow]) -> int:
    """기타자산.md 테이블에 rows를 이름 기준 upsert하고 기록된 행 수를 반환한다."""
    filepath = Path(asset_dir).expanduser() / EXPECTED_ASSET_FILENAME
    content = filepath.read_text(encoding="utf-8") if filepath.exists() else "# 기타 자산\n"
    lines = content.splitlines()

    pending = {r.name: r for r in rows}
    out: list[str] = []
    last_table_line = -1
    for line in lines:
        name = _first_cell(line)
        if name is not None:
            last_table_line = len(out)
            if name in pending:
                line = _format_row(pending.pop(name))
        out.append(line)

    if pending:
        # 테이블이 없으면 헤더를 새로 만들고, 있으면 마지막 테이블 행 뒤에 추가
        if last_table_line < 0:
            out.extend(["", _TABLE_HEADER, _TABLE_SEPARATOR])
            last_table_line = len(out) - 1
        new_rows = [_format_row(pending[name]) for name in pending]
        out[last_table_line + 1 : last_table_line + 1] = new_rows

    filepath.write_text("\n".join(out) + "\n", encoding="utf-8")
    logger.info("예상 자산 %d건 upsert: %s", len(rows), filepath)
    return len(rows)
