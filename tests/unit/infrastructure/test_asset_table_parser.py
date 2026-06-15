"""Tests for AssetTableParser"""
from decimal import Decimal

from src.domain.entities.asset import AssetType
from src.infrastructure.parsers.asset_table_parser import AssetTableParser


SIMPLE_TABLE = """# 현금/예금

| 자산명 | 기관 | 가치(원) | 비고 |
|--------|------|----------|------|
| 토스 예금 | 토스뱅크 | 50000000 | 비상금 |
| 주거래 예금 | 국민은행 | 30000000 | 생활비 |
"""

EMPTY_TABLE = """# 채권

| 자산명 | 기관 | 가치(원) | 비고 |
|--------|------|----------|------|
"""

NO_TABLE = """# 비고만 있는 파일

여기 테이블이 없습니다.
"""


class TestAssetTableParser:
    def test_parses_multiple_rows(self):
        parser = AssetTableParser()
        assets, warnings = parser.parse(SIMPLE_TABLE, AssetType.CASH)
        assert len(assets) == 2
        assert assets[0].name == "토스 예금"
        assert assets[0].value == Decimal("50000000")
        assert assets[0].institution == "토스뱅크"
        assert assets[0].description == "비상금"
        assert assets[0].type == AssetType.CASH

    def test_empty_table_returns_empty_list(self):
        parser = AssetTableParser()
        assets, warnings = parser.parse(EMPTY_TABLE, AssetType.BOND)
        assert assets == []

    def test_no_table_returns_empty_list(self):
        parser = AssetTableParser()
        assets, warnings = parser.parse(NO_TABLE, AssetType.CASH)
        assert assets == []

    def test_invalid_value_row_is_skipped_with_warning(self):
        bad_table = """# Test

| 자산명 | 기관 | 가치(원) | 비고 |
|--------|------|----------|------|
| 유효 | 은행 | 10000 | |
| 잘못됨 | 은행 | 숫자아님 | |
"""
        parser = AssetTableParser()
        assets, warnings = parser.parse(bad_table, AssetType.CASH)
        assert len(assets) == 1
        assert assets[0].name == "유효"
        assert len(warnings) == 1

    def test_strips_commas_and_units_from_value(self):
        table = """# Test

| 자산명 | 기관 | 가치(원) | 비고 |
|--------|------|----------|------|
| A | B | 50,000,000원 | |
"""
        parser = AssetTableParser()
        assets, warnings = parser.parse(table, AssetType.CASH)
        assert assets[0].value == Decimal("50000000")
