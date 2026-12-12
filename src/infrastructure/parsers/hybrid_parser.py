"""HybridParser for parsing both simple and compound investment formats"""
import logging
import os
import re
import subprocess
from datetime import date
from decimal import Decimal
from pathlib import Path
from typing import List, Optional

from src.domain.entities.investment_record import InvestmentRecord
from src.domain.entities.portfolio_history import PortfolioHistory

logger = logging.getLogger(__name__)


class HybridParser:
    """하이브리드 파서: 단일 및 복합 형식 모두 지원

    - 단일 형식: M.DD amount (e.g., 6.02 5.64)
    - 복합 형식: M.DD amount1 + amount2 + ... (e.g., 6.04 4.31 + 0.47 + 0.86)
    """

    def __init__(self, vault_path: Optional[str] = None, investment_file: str = "투자/투자.md"):
        if vault_path is None:
            vault_path = os.environ.get("OBSIDIAN_VAULT_PATH", os.path.expanduser("~/git/obsidian"))
        self.vault_path = Path(vault_path).expanduser().resolve()
        self.investment_file = investment_file

        # 패턴 정의
        # 단일 형식: M.DD amount
        self.simple_pattern = re.compile(r'^(\d{1,2})\.(\d{1,2})\s+(\d+\.?\d*)\s*$')
        # 복합 형식: M.DD amount1 + amount2 + ...
        self.compound_pattern = re.compile(r'^(\d{1,2})\.(\d{1,2})\s+(.+)$')

    def resolve_filepath(self) -> Path:
        """투자 마크다운 파일 경로 탐색 (기본 경로 우선, PARA 구조 2-Areas/투자/투자.md 폴백)"""
        primary = self.vault_path / self.investment_file
        if primary.exists():
            return primary
        fallback = self.vault_path / "2-Areas" / self.investment_file
        if fallback.exists():
            return fallback
        return primary

    def pull(self) -> str:
        """git pull on the Obsidian vault to get latest changes."""
        try:
            result = subprocess.run(
                ["git", "pull", "--ff-only"],
                cwd=str(self.vault_path),
                capture_output=True,
                text=True,
                timeout=30,
            )
            output = result.stdout.strip()
            logger.info(f"Obsidian git pull: {output}")
            return output
        except Exception as e:
            logger.warning(f"Obsidian git pull failed: {e}")
            return str(e)

    def parse(self, year: Optional[int] = None) -> PortfolioHistory:
        """Parse investment data with hybrid support.

        Automatically detects and handles both simple and compound formats.
        """
        filepath = self.resolve_filepath()
        if not filepath.exists():
            raise FileNotFoundError(f"투자 파일을 찾을 수 없습니다: {filepath}")

        text = filepath.read_text(encoding="utf-8")
        records = self._parse_records(text, year)
        return PortfolioHistory(records=records, year=year or date.today().year)

    def _parse_records(self, text: str, year: Optional[int] = None) -> List[InvestmentRecord]:
        """Parse records from markdown text, supporting both formats."""
        if year is None:
            year = date.today().year

        records: List[InvestmentRecord] = []
        for line in text.splitlines():
            line = line.strip()
            if not line:
                continue

            # 복합 형식 시도
            compound_match = self.compound_pattern.match(line)
            if compound_match:
                month = int(compound_match.group(1))
                day = int(compound_match.group(2))
                amounts_str = compound_match.group(3).strip()

                # + 로 구분된 금액 파싱
                amounts = [Decimal(a.strip()) for a in amounts_str.split('+') if a.strip()]

                # 합계 계산
                total_amount = sum(amounts)

                try:
                    d = date(year, month, day)
                    records.append(InvestmentRecord(date=d, amount_억=total_amount))
                    logger.debug(f"Parsed compound format: {line} -> {total_amount}")
                except ValueError:
                    logger.warning(f"Invalid date: {month}.{day}")
                continue

            # 단일 형식 시도
            simple_match = self.simple_pattern.match(line)
            if simple_match:
                month = int(simple_match.group(1))
                day = int(simple_match.group(2))
                amount = Decimal(simple_match.group(3))

                try:
                    d = date(year, month, day)
                    records.append(InvestmentRecord(date=d, amount_억=amount))
                    logger.debug(f"Parsed simple format: {line} -> {amount}")
                except ValueError:
                    logger.warning(f"Invalid date: {month}.{day}")
                continue

        return records

    def read_raw(self, year: Optional[int] = None) -> dict:
        """Read raw investment data as structured records with preserved frontmatter."""
        filepath = self.resolve_filepath()
        if not filepath.exists():
            raise FileNotFoundError(f"투자 파일을 찾을 수 없습니다: {filepath}")

        if year is None:
            year = date.today().year

        text = filepath.read_text(encoding="utf-8")
        frontmatter, body = self._split_frontmatter(text)

        records: List[dict] = []
        for line in body.splitlines():
            # Try both patterns
            compound_match = self.compound_pattern.match(line.strip())
            if compound_match:
                month = int(compound_match.group(1))
                day = int(compound_match.group(2))
                amounts_str = compound_match.group(3).strip()
                # Calculate total for raw display
                amounts = [Decimal(a.strip()) for a in amounts_str.split('+') if a.strip()]
                total_amount = str(sum(amounts))
                records.append({"month": month, "day": day, "amount": total_amount})
                continue

            simple_match = self.simple_pattern.match(line.strip())
            if simple_match:
                month = int(simple_match.group(1))
                day = int(simple_match.group(2))
                try:
                    date(year, month, day)
                except ValueError:
                    continue
                records.append({"month": month, "day": day, "amount": simple_match.group(3)})

        return {"year": year, "frontmatter": frontmatter, "records": records}

    def write_raw(self, year: int, frontmatter: str, records: List[dict]) -> None:
        """Write structured records back to the markdown file."""
        import calendar
        validated: List[tuple] = []
        for r in records:
            month = r["month"]
            day = r["day"]
            amount_str = str(r["amount"])
            amount = Decimal(amount_str)
            if amount < 0:
                raise ValueError(f"금액은 0 이상이어야 합니다: {amount_str}")
            max_day = calendar.monthrange(year, month)[1]
            if not 1 <= day <= max_day:
                raise ValueError(f"잘못된 날짜: {month}.{day} (최대 {max_day}일)")
            validated.append((month, day, amount_str))

        validated.sort(key=lambda x: (x[0], x[1]))

        lines: List[str] = []
        if frontmatter.strip():
            lines.append(frontmatter.rstrip())
            lines.append("")
        for month, day, amount in validated:
            lines.append(f"{month}.{day} {amount}")

        filepath = self.resolve_filepath()
        filepath.write_text("\n".join(lines) + "\n", encoding="utf-8")
        logger.info(f"Wrote {len(validated)} records to {filepath}")

    def _split_frontmatter(self, text: str) -> tuple:
        """Split text into (frontmatter_block, body)."""
        if not text.startswith("---"):
            return "", text
        end = text.find("---", 3)
        if end == -1:
            return "", text
        return text[: end + 3], text[end + 3 :].lstrip("\n")

    def commit(self, message: str) -> Optional[str]:
        """Git add + commit the investment file in the vault."""
        try:
            filepath = self.resolve_filepath()
            rel_path = str(filepath.relative_to(self.vault_path))
            subprocess.run(
                ["git", "add", rel_path],
                cwd=str(self.vault_path),
                capture_output=True,
                text=True,
                timeout=10,
            )
            result = subprocess.run(
                ["git", "commit", "-m", message],
                cwd=str(self.vault_path),
                capture_output=True,
                text=True,
                timeout=10,
            )
            if result.returncode != 0:
                logger.warning(f"Git commit failed: {result.stderr.strip()}")
                return None
            # Extract short hash
            hash_result = subprocess.run(
                ["git", "rev-parse", "--short", "HEAD"],
                cwd=str(self.vault_path),
                capture_output=True,
                text=True,
                timeout=5,
            )
            return hash_result.stdout.strip() or None
        except Exception as e:
            logger.warning(f"Git commit failed: {e}")
            return None
