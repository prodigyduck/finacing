"""Loader that scans the asset folder and parses all files"""
import logging
import os
from pathlib import Path
from typing import List, Tuple

from src.domain.entities.asset import Asset, AssetType
from src.domain.entities.liability import Liability, LiabilityType
from src.infrastructure.parsers.asset_table_parser import AssetTableParser
from src.infrastructure.parsers.liability_table_parser import LiabilityTableParser

logger = logging.getLogger(__name__)


class AssetFileLoader:
    """자산 폴더 전체 스캔 및 통합 로더"""

    ASSET_FILE_MAP = {
        "현금예금.md": AssetType.CASH,
        "주식펀드.md": AssetType.STOCK,
        "부동산.md": AssetType.REAL_ESTATE,
        "채권.md": AssetType.BOND,
        "암호화폐.md": AssetType.CRYPTO,
        "보험연금.md": AssetType.INSURANCE,
        "기타자산.md": AssetType.OTHER,
    }

    LIABILITY_FILE_MAP = {
        "부채/주택담보.md": LiabilityType.MORTGAGE,
        "부채/신용대출.md": LiabilityType.CREDIT_LOAN,
        "부채/자동차할부.md": LiabilityType.CAR_LOAN,
        "부채/신용카드.md": LiabilityType.CREDIT_CARD,
        "부채/학자금대출.md": LiabilityType.STUDENT_LOAN,
        "부채/기타부채.md": LiabilityType.OTHER,
    }

    def __init__(self, base_path: str = None):
        if base_path is None:
            base_path = os.environ.get(
                "OBSIDIAN_ASSET_PATH",
                os.path.expanduser("~/git/obsidian/투자/자산"),
            )
        self.base_path = Path(base_path).expanduser()
        self.asset_parser = AssetTableParser()
        self.liability_parser = LiabilityTableParser()

    def load_all(self) -> Tuple[List[Asset], List[Liability], List[str]]:
        """Scan all mapped files and return (assets, liabilities, warnings)."""
        assets: List[Asset] = []
        liabilities: List[Liability] = []
        warnings: List[str] = []

        if not self.base_path.exists():
            msg = f"자산 폴더 경로를 찾을 수 없습니다: {self.base_path}"
            logger.warning(msg)
            return [], [], [msg]

        for filename, asset_type in self.ASSET_FILE_MAP.items():
            filepath = self.base_path / filename
            if not filepath.exists():
                continue
            try:
                content = self._read_file(filepath)
                parsed, w = self.asset_parser.parse(content, asset_type)
                assets.extend(parsed)
                warnings.extend(w)
            except Exception as e:
                warnings.append(f"{filename} 파싱 실패: {e}")

        for filename, liability_type in self.LIABILITY_FILE_MAP.items():
            filepath = self.base_path / filename
            if not filepath.exists():
                continue
            try:
                content = self._read_file(filepath)
                parsed, w = self.liability_parser.parse(content, liability_type)
                liabilities.extend(parsed)
                warnings.extend(w)
            except Exception as e:
                warnings.append(f"{filename} 파싱 실패: {e}")

        return assets, liabilities, warnings

    def _read_file(self, filepath: Path) -> str:
        """Read file content, handling BOM."""
        raw = filepath.read_bytes()
        if raw.startswith(b"\xef\xbb\xbf"):
            raw = raw[3:]
        return raw.decode("utf-8")
