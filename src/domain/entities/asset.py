"""Asset entity for personal asset management"""
from dataclasses import dataclass
from decimal import Decimal
from enum import Enum
from typing import Optional


class AssetType(Enum):
    """자산 유형 (표준 7종)"""
    CASH = "cash"
    STOCK = "stock"
    REAL_ESTATE = "real_estate"
    BOND = "bond"
    CRYPTO = "crypto"
    INSURANCE = "insurance"
    OTHER = "other"


@dataclass(frozen=True)
class Asset:
    """자산 엔티티"""
    name: str
    type: AssetType
    value: Decimal
    institution: Optional[str] = None
    description: Optional[str] = None

    def __post_init__(self) -> None:
        if not self.name or not self.name.strip():
            raise ValueError("자산명은 비어있을 수 없습니다")
        if self.value < 0:
            raise ValueError("자산 가치는 음수일 수 없습니다")
