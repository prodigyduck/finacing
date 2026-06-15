"""Tests for AssetSnapshot aggregate"""
from datetime import date
from decimal import Decimal

import pytest

from src.domain.entities.asset import Asset, AssetType
from src.domain.entities.liability import Liability, LiabilityType
from src.domain.entities.asset_snapshot import AssetSnapshot


def _asset(name, value, atype=AssetType.CASH):
    return Asset(name=name, type=atype, value=Decimal(value))


def _liability(name, value, ltype=LiabilityType.MORTGAGE):
    return Liability(name=name, type=ltype, value=Decimal(value))


class TestAssetSnapshot:
    def test_creates_with_assets_and_liabilities(self):
        snapshot = AssetSnapshot(
            total_assets=Decimal("800000000"),
            total_liabilities=Decimal("300000000"),
            net_worth=Decimal("500000000"),
            assets=[_asset("A", "1000")],
            liabilities=[_liability("L", "500")],
            snapshot_date=date(2026, 6, 15),
        )
        assert snapshot.net_worth == Decimal("500000000")
        assert snapshot.warnings == []  # default empty list

    def test_is_frozen(self):
        snapshot = AssetSnapshot(
            total_assets=Decimal("0"),
            total_liabilities=Decimal("0"),
            net_worth=Decimal("0"),
            assets=[],
            liabilities=[],
            snapshot_date=date(2026, 6, 15),
        )
        with pytest.raises(Exception):
            snapshot.total_assets = Decimal("100")

    def test_empty_snapshot_has_zero_net_worth(self):
        snapshot = AssetSnapshot(
            total_assets=Decimal("0"),
            total_liabilities=Decimal("0"),
            net_worth=Decimal("0"),
            assets=[],
            liabilities=[],
            snapshot_date=date(2026, 6, 15),
        )
        assert snapshot.net_worth == Decimal("0")
        assert snapshot.assets == []

    def test_accepts_warnings(self):
        snapshot = AssetSnapshot(
            total_assets=Decimal("1000"),
            total_liabilities=Decimal("0"),
            net_worth=Decimal("1000"),
            assets=[_asset("A", "1000")],
            liabilities=[],
            snapshot_date=date(2026, 6, 15),
            warnings=["file X failed to parse"],
        )
        assert snapshot.warnings == ["file X failed to parse"]

    def test_each_instance_has_independent_warnings_default(self):
        """default_factory must not share the list across instances"""
        s1 = AssetSnapshot(
            total_assets=Decimal("0"), total_liabilities=Decimal("0"),
            net_worth=Decimal("0"), assets=[], liabilities=[], snapshot_date=date(2026, 6, 15),
        )
        s2 = AssetSnapshot(
            total_assets=Decimal("0"), total_liabilities=Decimal("0"),
            net_worth=Decimal("0"), assets=[], liabilities=[], snapshot_date=date(2026, 6, 15),
        )
        s1.warnings.append("test")
        assert s2.warnings == []
