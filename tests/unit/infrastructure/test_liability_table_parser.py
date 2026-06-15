"""Tests for LiabilityTableParser"""
from decimal import Decimal

from src.domain.entities.liability import LiabilityType
from src.infrastructure.parsers.liability_table_parser import LiabilityTableParser


LIABILITY_TABLE = """# 주택담보대출

| 부채명 | 기관 | 잔액(원) | 이자율(%) | 비고 |
|--------|------|----------|-----------|------|
| 아파트 대출 | 국민은행 | 300000000 | 3.5 | 30년 만기 |
"""


class TestLiabilityTableParser:
    def test_parses_liability_with_interest_rate(self):
        parser = LiabilityTableParser()
        liabilities, warnings = parser.parse(LIABILITY_TABLE, LiabilityType.MORTGAGE)
        assert len(liabilities) == 1
        assert liabilities[0].name == "아파트 대출"
        assert liabilities[0].value == Decimal("300000000")
        assert liabilities[0].interest_rate == Decimal("3.5")
        assert liabilities[0].type == LiabilityType.MORTGAGE

    def test_missing_interest_rate_defaults_to_none(self):
        table = """# Test

| 부채명 | 기관 | 잔액(원) | 이자율(%) | 비고 |
|--------|------|----------|-----------|------|
| 카드 | 삼성 | 500000 | | |
"""
        parser = LiabilityTableParser()
        liabilities, warnings = parser.parse(table, LiabilityType.CREDIT_CARD)
        assert liabilities[0].interest_rate is None

    def test_empty_table_returns_empty(self):
        table = """# Test

| 부채명 | 기관 | 잔액(원) | 이자율(%) | 비고 |
|--------|------|----------|-----------|------|
"""
        parser = LiabilityTableParser()
        liabilities, warnings = parser.parse(table, LiabilityType.MORTGAGE)
        assert liabilities == []
