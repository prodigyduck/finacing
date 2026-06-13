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
        filepath = self.vault_path / self.investment_file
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

    def commit(self, message: str) -> Optional[str]:
        """Git add + commit the investment file in the vault."""
        try:
            subprocess.run(
                ["git", "add", self.investment_file],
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
