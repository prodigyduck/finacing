"""Use case: get integrated asset snapshot"""
from datetime import date
from decimal import Decimal
from typing import List, Optional

from src.domain.entities.asset_snapshot import AssetSnapshot


class GetAssetSnapshot:
    """통합 자산 현황 조회 유스케이스"""

    def __init__(self, loader, investment_adapter):
        self.loader = loader
        self.investment_adapter = investment_adapter

    def execute(self, investment_accounts: Optional[List] = None) -> AssetSnapshot:
        assets, liabilities, warnings = self.loader.load_all()
        investment_assets = self.investment_adapter.to_assets(investment_accounts or [])
        all_assets = list(assets) + list(investment_assets)

        total_assets = sum((a.value for a in all_assets), Decimal("0"))
        total_liabilities = sum((l.value for l in liabilities), Decimal("0"))

        return AssetSnapshot(
            total_assets=total_assets,
            total_liabilities=total_liabilities,
            net_worth=total_assets - total_liabilities,
            assets=all_assets,
            liabilities=list(liabilities),
            snapshot_date=date.today(),
            warnings=list(warnings),
        )
