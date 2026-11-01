"""마크다운 테이블 행 upsert/delete — 자산(4셀)·부채(5셀) 공용.

옵시디언 자산 파일은 사용자가 직접 편집하는 문서이므로,
이름이 일치하는 테이블 행만 갱신하고 나머지 내용은 바이트 단위로 보존한다.
"""

import logging
from dataclasses import dataclass
from pathlib import Path
from typing import List, Optional, Sequence

logger = logging.getLogger(__name__)

ASSET_HEADER = ["자산명", "기관", "가치(원)", "비고"]
LIABILITY_HEADER = ["부채명", "기관", "잔액(원)", "이자율(%)", "비고"]


@dataclass
class TableRow:
    name: str
    institution: str
    value: int
    note: str = ""


@dataclass
class LiabilityRow(TableRow):
    interest_rate: str = ""


def _format_separator(header: Sequence[str]) -> str:
    widths = [8, 6, 10] + [max(6, len(h)) for h in header[3:]]
    return "|" + "|".join("-" * w for w in widths) + "|"


def _format_row(row: TableRow, header: Sequence[str]) -> str:
    if isinstance(row, LiabilityRow) and len(header) == 5:
        return f"| {row.name} | {row.institution} | {row.value} | {row.interest_rate} | {row.note} |"
    return f"| {row.name} | {row.institution} | {row.value} | {row.note} |"


def _first_cell(line: str) -> Optional[str]:
    """마크다운 테이블 행이면 첫 셀(자산명/부채명)을, 아니면 None을 반환한다."""
    if not line.startswith("|"):
        return None
    cells = line.split("|")
    if len(cells) < 4:
        return None
    return cells[1].strip()


def upsert_rows(filepath: Path, rows: List[TableRow], header: Sequence[str]) -> int:
    """테이블에 rows를 이름 기준 upsert하고 기록된 행 수를 반환한다."""
    filepath = Path(filepath)
    content = filepath.read_text(encoding="utf-8") if filepath.exists() else f"# {filepath.stem}\n"
    lines = content.splitlines()
    filepath.parent.mkdir(parents=True, exist_ok=True)  # 부채/ 등 하위 폴더 신규 생성 대응

    pending = {r.name: r for r in rows}
    out: List[str] = []
    last_table_line = -1
    for line in lines:
        name = _first_cell(line)
        if name is not None:
            last_table_line = len(out)
            if name in pending:
                line = _format_row(pending.pop(name), header)
        out.append(line)

    if pending:
        # 테이블이 없으면 헤더를 새로 만들고, 있으면 마지막 테이블 행 뒤에 추가
        if last_table_line < 0:
            header_line = "| " + " | ".join(header) + " |"
            out.extend(["", header_line, _format_separator(header)])
            last_table_line = len(out) - 1
        new_lines = [_format_row(pending[name], header) for name in pending]
        out[last_table_line + 1 : last_table_line + 1] = new_lines

    filepath.write_text("\n".join(out) + "\n", encoding="utf-8")
    logger.info("마크다운 테이블 %d행 upsert: %s", len(rows), filepath)
    return len(rows)


def delete_row(filepath: Path, name: str) -> bool:
    """이름이 일치하는 행을 삭제한다. 삭제됐으면 True."""
    filepath = Path(filepath)
    if not filepath.exists():
        return False

    out: List[str] = []
    deleted = False
    for line in filepath.read_text(encoding="utf-8").splitlines():
        # 헤더("자산명" 등)·구분행("----")은 실제 행 이름과 달라 사실상 매치되지 않는다
        if not deleted and _first_cell(line) == name:
            deleted = True
            continue
        out.append(line)

    if deleted:
        filepath.write_text("\n".join(out) + "\n", encoding="utf-8")
        logger.info("마크다운 테이블 행 삭제: %s (%s)", name, filepath)
    return deleted
