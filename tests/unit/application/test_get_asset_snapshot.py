"""Tests for GetAssetSnapshot use case"""
from datetime import date
from decimal import Decimal

from src.domain.entities.asset import Asset, AssetType
from src.domain.entities.liability import Liability, LiabilityType
from src.application.use_cases.get_asset_snapshot import GetAssetSnapshot


class FakeLoader:
    def __init__(self, assets, liabilities, warnings=None):
        self._assets = assets
        self._liabilities = liabilities
        self._warnings = warnings or []

    def load_all(self):
        return self._assets, self._liabilities, self._warnings


class FakeInvestmentAdapter:
    def __init__(self, assets):
        self._assets = assets

    def to_assets(self, accounts):
        return self._assets


class TestGetAssetSnapshot:
    def test_empty_data_returns_zero_snapshot(self):
        uc = GetAssetSnapshot(loader=FakeLoader([], []), investment_adapter=FakeInvestmentAdapter([]))
        snapshot = uc.execute()
        assert snapshot.total_assets == Decimal("0")
        assert snapshot.total_liabilities == Decimal("0")
        assert snapshot.net_worth == Decimal("0")

    def test_assets_only_net_worth_equals_total_assets(self):
        assets = [Asset(name="A", type=AssetType.CASH, value=Decimal("1000"))]
        uc = GetAssetSnapshot(loader=FakeLoader(assets, []), investment_adapter=FakeInvestmentAdapter([]))
        snapshot = uc.execute()
        assert snapshot.total_assets == Decimal("1000")
        assert snapshot.net_worth == Decimal("1000")

    def test_net_worth_is_assets_minus_liabilities(self):
        assets = [Asset(name="A", type=AssetType.CASH, value=Decimal("1000"))]
        liabilities = [Liability(name="L", type=LiabilityType.MORTGAGE, value=Decimal("300"))]
        uc = GetAssetSnapshot(loader=FakeLoader(assets, liabilities), investment_adapter=FakeInvestmentAdapter([]))
        snapshot = uc.execute()
        assert snapshot.net_worth == Decimal("700")

    def test_merges_investment_assets(self):
        file_assets = [Asset(name="예금", type=AssetType.CASH, value=Decimal("5000"))]
        investment_assets = [Asset(name="키움", type=AssetType.STOCK, value=Decimal("3000"))]
        uc = GetAssetSnapshot(
            loader=FakeLoader(file_assets, []),
            investment_adapter=FakeInvestmentAdapter(investment_assets),
        )
        snapshot = uc.execute()
        assert snapshot.total_assets == Decimal("8000")
        assert len(snapshot.assets) == 2

    def test_propagates_warnings(self):
        uc = GetAssetSnapshot(
            loader=FakeLoader([], [], warnings=["file X bad"]),
            investment_adapter=FakeInvestmentAdapter([]),
        )
        snapshot = uc.execute()
        assert "file X bad" in snapshot.warnings
