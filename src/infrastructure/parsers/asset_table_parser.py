"""Parser for markdown-table-formatted asset files"""
import re
from decimal import Decimal, InvalidOperation
from typing import List, Tuple

from src.domain.entities.asset import Asset, AssetType


class AssetTableParser:
    """마크다운 테이블 형식의 자산 파일 파서"""

    def parse(self, content: str, asset_type: AssetType) -> Tuple[List[Asset], List[str]]:
        """Parse a markdown table into Asset entities.

        Returns:
            (parsed_assets, warnings)
        """
        assets: List[Asset] = []
        warnings: List[str] = []
        for row in self._extract_table_rows(content):
            name, institution, value_str, description = row
            try:
                value = self._parse_value(value_str)
                assets.append(Asset(
                    name=name.strip(),
                    type=asset_type,
                    value=value,
                    institution=institution.strip() or None,
                    description=description.strip() or None,
                ))
            except (ValueError, InvalidOperation) as e:
                warnings.append(f"행 파싱 실패 ({name}): {e}")
        return assets, warnings

    def _extract_table_rows(self, content: str) -> List[Tuple[str, str, str, str]]:
        """Extract data rows (skip header + separator) as 4-tuples."""
        lines = content.splitlines()
        rows: List[Tuple[str, str, str, str]] = []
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
                # first | line is header, second is separator
                if all(re.match(r"^[-:]+$", c) for c in cells if cells):
                    separator_seen = True
                in_table = True
                continue
            if len(cells) >= 3:
                while len(cells) < 4:
                    cells.append("")
                rows.append((cells[0], cells[1], cells[2], cells[3]))
        return rows

    def _parse_value(self, value_str: str) -> Decimal:
        """Parse a value string, stripping commas and units."""
        cleaned = re.sub(r"[,원]", "", value_str).strip()
        if not cleaned:
            raise ValueError("빈 값")
        return Decimal(cleaned)
