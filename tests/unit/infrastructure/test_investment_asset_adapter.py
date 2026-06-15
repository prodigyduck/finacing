"""Tests for InvestmentAssetAdapter"""
from decimal import Decimal

from src.infrastructure.parsers.investment_asset_adapter import InvestmentAssetAdapter


class FakeAccount:
    """Minimal stand-in for the domain Account record shape we adapt from."""
    def __init__(self, name, total_amount_억):
        self.account_name = name
        self.total_amount_억 = Decimal(total_amount_억)


class TestInvestmentAssetAdapter:
    def test_converts_account_to_stock_asset(self):
        adapter = InvestmentAssetAdapter()
        accounts = [FakeAccount("키움 계좌", "2.5")]
        assets = adapter.to_assets(accounts)
        assert len(assets) == 1
        assert assets[0].name == "키움 계좌"
        assert assets[0].value == Decimal("2.5") * Decimal("100000000")  # 억 → 원
        assert assets[0].type.value == "stock"

    def test_empty_accounts_returns_empty(self):
        adapter = InvestmentAssetAdapter()
        assert adapter.to_assets([]) == []

    def test_multiple_accounts(self):
        adapter = InvestmentAssetAdapter()
        accounts = [FakeAccount("A", "1.0"), FakeAccount("B", "2.0")]
        assets = adapter.to_assets(accounts)
        assert len(assets) == 2
