"""Parser for markdown-table-formatted liability files"""
import re
from decimal import Decimal, InvalidOperation
from typing import List, Optional, Tuple

from src.domain.entities.liability import Liability, LiabilityType


class LiabilityTableParser:
    """마크다운 테이블 형식의 부채 파일 파서"""

    def parse(self, content: str, liability_type: LiabilityType) -> Tuple[List[Liability], List[str]]:
        liabilities: List[Liability] = []
        warnings: List[str] = []
        for row in self._extract_table_rows(content):
            name, institution, value_str, rate_str, description = row
            try:
                value = self._parse_value(value_str)
                rate = self._parse_rate(rate_str)
                liabilities.append(Liability(
                    name=name.strip(),
                    type=liability_type,
                    value=value,
                    institution=institution.strip() or None,
                    interest_rate=rate,
                    description=description.strip() or None,
                ))
            except (ValueError, InvalidOperation) as e:
                warnings.append(f"행 파싱 실패 ({name}): {e}")
        return liabilities, warnings

    def _extract_table_rows(self, content: str) -> List[Tuple[str, str, str, str, str]]:
        lines = content.splitlines()
        rows: List[Tuple[str, str, str, str, str]] = []
        in_table = False
        separator_seen = False
        for line in lines:
            stripped = line.strip()
            if not stripped.startswith("|"):
                if in_table and rows:
                    break
                continue
            cells = [c.strip() for c in stripped.strip("|").split("|")]
            if not separator_seen:
                if all(re.match(r"^[-:]+$", c) for c in cells if cells):
                    separator_seen = True
                in_table = True
                continue
            while len(cells) < 5:
                cells.append("")
            rows.append((cells[0], cells[1], cells[2], cells[3], cells[4]))
        return rows

    def _parse_value(self, value_str: str) -> Decimal:
        cleaned = re.sub(r"[,원]", "", value_str).strip()
        if not cleaned:
            raise ValueError("빈 값")
        return Decimal(cleaned)

    def _parse_rate(self, rate_str: str) -> Optional[Decimal]:
        cleaned = re.sub(r"[%]", "", rate_str).strip()
        if not cleaned:
            return None
        return Decimal(cleaned)
