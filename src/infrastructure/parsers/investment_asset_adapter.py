"""Adapter converting existing investment Account records to Asset entities"""
from decimal import Decimal
from typing import List

from src.domain.entities.asset import Asset, AssetType

# 1 억 = 100,000,000 원
_EOK_TO_WON = Decimal("100000000")


class InvestmentAssetAdapter:
    """기존 투자 계좌 데이터 → Asset(type=STOCK) 변환 어댑터"""

    def to_assets(self, accounts: List) -> List[Asset]:
        """Convert account records to STOCK assets.

        Expects each account to expose `account_name` (str) and
        `total_amount_억` (Decimal, in 억 units).
        """
        assets: List[Asset] = []
        for account in accounts:
            name = getattr(account, "account_name", None)
            amount_억 = getattr(account, "total_amount_억", None)
            if not name or amount_억 is None:
                continue
            value = Decimal(amount_억) * _EOK_TO_WON
            assets.append(Asset(
                name=name,
                type=AssetType.STOCK,
                value=value,
            ))
        return assets
