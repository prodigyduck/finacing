"""Tests for Liability entity"""
import pytest
from decimal import Decimal

from src.domain.entities.liability import Liability, LiabilityType


class TestLiabilityType:
    def test_has_six_standard_types(self):
        types = {t.value for t in LiabilityType}
        assert types == {"mortgage", "credit_loan", "car_loan", "credit_card", "student_loan", "other"}


class TestLiability:
    def test_creates_valid_liability(self):
        liability = Liability(name="아파트 대출", type=LiabilityType.MORTGAGE, value=Decimal("300000000"))
        assert liability.name == "아파트 대출"
        assert liability.type == LiabilityType.MORTGAGE
        assert liability.interest_rate is None

    def test_creates_with_interest_rate(self):
        liability = Liability(
            name="대출",
            type=LiabilityType.MORTGAGE,
            value=Decimal("300000000"),
            interest_rate=Decimal("3.5"),
        )
        assert liability.interest_rate == Decimal("3.5")

    def test_is_frozen(self):
        liability = Liability(name="L", type=LiabilityType.MORTGAGE, value=Decimal("100"))
        with pytest.raises((AttributeError, Exception)):
            liability.name = "X"

    def test_rejects_empty_name(self):
        with pytest.raises(ValueError, match="부채명은 비어있을 수 없습니다"):
            Liability(name="", type=LiabilityType.MORTGAGE, value=Decimal("100"))

    def test_rejects_negative_value(self):
        with pytest.raises(ValueError, match="부채 잔액은 음수일 수 없습니다"):
            Liability(name="L", type=LiabilityType.MORTGAGE, value=Decimal("-1"))
