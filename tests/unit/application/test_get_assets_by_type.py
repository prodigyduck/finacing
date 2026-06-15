"""Tests for GetAssetsByType use case"""
from decimal import Decimal

from src.domain.entities.asset import Asset, AssetType
from src.application.use_cases.get_assets_by_type import GetAssetsByType


class TestGetAssetsByType:
    def test_groups_assets_by_type(self):
        assets = [
            Asset(name="A1", type=AssetType.CASH, value=Decimal("1000")),
            Asset(name="A2", type=AssetType.CASH, value=Decimal("2000")),
            Asset(name="B1", type=AssetType.STOCK, value=Decimal("5000")),
        ]
        uc = GetAssetsByType()
        result = uc.execute(assets)
        cash = next(r for r in result if r.type == AssetType.CASH)
        stock = next(r for r in result if r.type == AssetType.STOCK)
        assert cash.total == Decimal("3000")
        assert cash.count == 2
        assert stock.total == Decimal("5000")
        assert stock.count == 1

    def test_empty_assets_returns_empty_list(self):
        uc = GetAssetsByType()
        assert uc.execute([]) == []

    def test_summary_has_label(self):
        assets = [Asset(name="A", type=AssetType.REAL_ESTATE, value=Decimal("100"))]
        uc = GetAssetsByType()
        result = uc.execute(assets)
        assert result[0].label == "부동산"

    def test_labels_for_all_types(self):
        uc = GetAssetsByType()
        labels = uc._type_labels()
        assert labels[AssetType.CASH] == "현금/예금"
        assert labels[AssetType.CRYPTO] == "암호화폐"
