"""Tests for Asset entity"""
import pytest
from decimal import Decimal

from src.domain.entities.asset import Asset, AssetType


class TestAssetType:
    def test_has_seven_standard_types(self):
        types = {t.value for t in AssetType}
        assert types == {"cash", "stock", "real_estate", "bond", "crypto", "insurance", "other"}


class TestAsset:
    def test_creates_valid_asset(self):
        asset = Asset(name="토스 예금", type=AssetType.CASH, value=Decimal("50000000"))
        assert asset.name == "토스 예금"
        assert asset.type == AssetType.CASH
        assert asset.value == Decimal("50000000")
        assert asset.institution is None
        assert asset.description is None

    def test_creates_with_all_fields(self):
        asset = Asset(
            name="토스 예금",
            type=AssetType.CASH,
            value=Decimal("50000000"),
            institution="토스뱅크",
            description="비상금",
        )
        assert asset.institution == "토스뱅크"
        assert asset.description == "비상금"

    def test_is_frozen(self):
        asset = Asset(name="A", type=AssetType.CASH, value=Decimal("100"))
        with pytest.raises((AttributeError, Exception)):
            asset.name = "B"  # frozen dataclass

    def test_rejects_empty_name(self):
        with pytest.raises(ValueError, match="자산명은 비어있을 수 없습니다"):
            Asset(name="", type=AssetType.CASH, value=Decimal("100"))

    def test_rejects_whitespace_only_name(self):
        with pytest.raises(ValueError, match="자산명은 비어있을 수 없습니다"):
            Asset(name="   ", type=AssetType.CASH, value=Decimal("100"))

    def test_rejects_negative_value(self):
        with pytest.raises(ValueError, match="자산 가치는 음수일 수 없습니다"):
            Asset(name="A", type=AssetType.CASH, value=Decimal("-1"))

    def test_allows_zero_value(self):
        asset = Asset(name="A", type=AssetType.CASH, value=Decimal("0"))
        assert asset.value == Decimal("0")
