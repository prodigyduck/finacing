"""AssetSnapshot aggregate for integrated asset overview"""
from dataclasses import dataclass, field
from datetime import date
from decimal import Decimal
from typing import List

from src.domain.entities.asset import Asset
from src.domain.entities.liability import Liability


@dataclass(frozen=True)
class AssetSnapshot:
    """통합 자산 스냅샷"""
    total_assets: Decimal
    total_liabilities: Decimal
    net_worth: Decimal
    assets: List[Asset]
    liabilities: List[Liability]
    snapshot_date: date
    warnings: List[str] = field(default_factory=list)
