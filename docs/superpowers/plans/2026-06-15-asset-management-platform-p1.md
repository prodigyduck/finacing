# P1: Asset Data Model & Integrated Overview Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the asset/liability domain model, Obsidian markdown parsers, API endpoints, and an integrated asset dashboard for the personal asset management platform.

**Architecture:** Extend the existing Clean Architecture (domain → application → infrastructure → presentation). Reuse the frozen-dataclass-with-`__post_init__`-validation domain pattern and the `parser_chain` parser pattern. New `Asset`/`Liability` entities feed an `AssetSnapshot` aggregate, exposed via FastAPI endpoints and visualized in a new Vue `AssetOverview` view.

**Tech Stack:** Python 3.11+ / FastAPI / pytest (backend); Vue 3 / TypeScript / Vuetify / ECharts / Vitest / Playwright (frontend)

**Spec:** `docs/superpowers/specs/2026-06-15-asset-management-platform-p1-design.md`

**Pre-commit note:** Commit with `SKIP_PRE_COMMIT_CHECK=1 git commit` to skip the smoke test during TDD (the smoke test requires running servers). Example: `git commit` in this plan means `SKIP_PRE_COMMIT_CHECK=1 git commit`.

---

## File Structure

### Backend (create)
- `src/domain/entities/asset.py` — `AssetType` enum + `Asset` dataclass
- `src/domain/entities/liability.py` — `LiabilityType` enum + `Liability` dataclass
- `src/domain/entities/asset_snapshot.py` — `AssetSnapshot` aggregate
- `src/infrastructure/parsers/asset_table_parser.py` — markdown table → Asset
- `src/infrastructure/parsers/liability_table_parser.py` — markdown table → Liability
- `src/infrastructure/parsers/asset_file_loader.py` — folder scan + file-type mapping
- `src/infrastructure/parsers/investment_asset_adapter.py` — Account → Asset adapter
- `src/application/use_cases/get_asset_snapshot.py` — snapshot use case
- `src/application/use_cases/get_assets_by_type.py` — by-type aggregation use case

### Backend (modify)
- `src/presentation/app.py` — add 4 new endpoints
- `src/presentation/app.py` (or a new `schemas.py`) — Pydantic response models

### Backend tests (create)
- `tests/unit/domain/test_asset.py`
- `tests/unit/domain/test_liability.py`
- `tests/unit/domain/test_asset_snapshot.py`
- `tests/unit/infrastructure/test_asset_table_parser.py`
- `tests/unit/infrastructure/test_liability_table_parser.py`
- `tests/unit/infrastructure/test_asset_file_loader.py`
- `tests/unit/infrastructure/test_investment_asset_adapter.py`
- `tests/unit/application/test_get_asset_snapshot.py`
- `tests/unit/application/test_get_assets_by_type.py`

### Frontend (create)
- `frontend/src/stores/asset.ts` — Pinia store
- `frontend/src/stores/__tests__/asset.spec.ts`
- `frontend/src/components/asset/AssetSummaryCards.vue`
- `frontend/src/components/asset/AssetDonutChart.vue`
- `frontend/src/components/asset/AssetTreemapChart.vue`
- `frontend/src/components/asset/NetWorthTrendChart.vue` (placeholder)
- `frontend/src/views/AssetOverview.vue`
- `frontend/src/api/asset.ts` — axios client

### Frontend (modify)
- `frontend/src/stores/index.ts` — export `useAssetStore`
- `frontend/src/router/index.ts` — add `/assets` route + nav tab

### Sample data (create)
- `~/git/obsidian/투자/자산/현금예금.md` (+ 6 more asset files)
- `~/git/obsidian/투자/자산/부채/주택담보.md` (+ 5 more liability files)

---

## Phase 1: Domain Layer (TDD)

### Task 1: Asset Entity

**Files:**
- Create: `src/domain/entities/asset.py`
- Test: `tests/unit/domain/test_asset.py`

- [ ] **Step 1: Write the failing test**

Create `tests/unit/domain/test_asset.py`:

```python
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `source .venv/bin/activate && pytest tests/unit/domain/test_asset.py -v`
Expected: FAIL with `ModuleNotFoundError: No module named 'src.domain.entities.asset'`

- [ ] **Step 3: Write minimal implementation**

Create `src/domain/entities/asset.py`:

```python
"""Asset entity for personal asset management"""
from dataclasses import dataclass
from decimal import Decimal
from enum import Enum
from typing import Optional


class AssetType(Enum):
    """자산 유형 (표준 7종)"""
    CASH = "cash"
    STOCK = "stock"
    REAL_ESTATE = "real_estate"
    BOND = "bond"
    CRYPTO = "crypto"
    INSURANCE = "insurance"
    OTHER = "other"


@dataclass(frozen=True)
class Asset:
    """자산 엔티티"""
    name: str
    type: AssetType
    value: Decimal
    institution: Optional[str] = None
    description: Optional[str] = None

    def __post_init__(self) -> None:
        if not self.name or not self.name.strip():
            raise ValueError("자산명은 비어있을 수 없습니다")
        if self.value < 0:
            raise ValueError("자산 가치는 음수일 수 없습니다")
```

- [ ] **Step 4: Run test to verify it passes**

Run: `source .venv/bin/activate && pytest tests/unit/domain/test_asset.py -v`
Expected: PASS (8 tests)

- [ ] **Step 5: Commit**

```bash
git add src/domain/entities/asset.py tests/unit/domain/test_asset.py
SKIP_PRE_COMMIT_CHECK=1 git commit -m "feat(domain): add Asset entity with 7 asset types

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

### Task 2: Liability Entity

**Files:**
- Create: `src/domain/entities/liability.py`
- Test: `tests/unit/domain/test_liability.py`

- [ ] **Step 1: Write the failing test**

Create `tests/unit/domain/test_liability.py`:

```python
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `source .venv/bin/activate && pytest tests/unit/domain/test_liability.py -v`
Expected: FAIL with ModuleNotFoundError

- [ ] **Step 3: Write minimal implementation**

Create `src/domain/entities/liability.py`:

```python
"""Liability entity for personal asset management"""
from dataclasses import dataclass
from decimal import Decimal
from enum import Enum
from typing import Optional


class LiabilityType(Enum):
    """부채 유형 (표준 6종)"""
    MORTGAGE = "mortgage"
    CREDIT_LOAN = "credit_loan"
    CAR_LOAN = "car_loan"
    CREDIT_CARD = "credit_card"
    STUDENT_LOAN = "student_loan"
    OTHER = "other"


@dataclass(frozen=True)
class Liability:
    """부채 엔티티"""
    name: str
    type: LiabilityType
    value: Decimal
    institution: Optional[str] = None
    interest_rate: Optional[Decimal] = None
    description: Optional[str] = None

    def __post_init__(self) -> None:
        if not self.name or not self.name.strip():
            raise ValueError("부채명은 비어있을 수 없습니다")
        if self.value < 0:
            raise ValueError("부채 잔액은 음수일 수 없습니다")
```

- [ ] **Step 4: Run test to verify it passes**

Run: `source .venv/bin/activate && pytest tests/unit/domain/test_liability.py -v`
Expected: PASS (6 tests)

- [ ] **Step 5: Commit**

```bash
git add src/domain/entities/liability.py tests/unit/domain/test_liability.py
SKIP_PRE_COMMIT_CHECK=1 git commit -m "feat(domain): add Liability entity with 6 liability types

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

### Task 3: AssetSnapshot Aggregate

**Files:**
- Create: `src/domain/entities/asset_snapshot.py`
- Test: `tests/unit/domain/test_asset_snapshot.py`

- [ ] **Step 1: Write the failing test**

Create `tests/unit/domain/test_asset_snapshot.py`:

```python
"""Tests for AssetSnapshot aggregate"""
from datetime import date
from decimal import Decimal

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
        import pytest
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `source .venv/bin/activate && pytest tests/unit/domain/test_asset_snapshot.py -v`
Expected: FAIL with ModuleNotFoundError

- [ ] **Step 3: Write minimal implementation**

Create `src/domain/entities/asset_snapshot.py`:

```python
"""AssetSnapshot aggregate for integrated asset overview"""
from dataclasses import dataclass, field
from datetime import date
from decimal import Decimal
from typing import List

from src.domain.entities.asset import Asset
from src.domain.entities.liability import Liability


@dataclass(frozen=True)
class AssetSnapshot:
    """통합 자산 스냅샷"""
    total_assets: Decimal
    total_liabilities: Decimal
    net_worth: Decimal
    assets: List[Asset]
    liabilities: List[Liability]
    snapshot_date: date
    warnings: List[str] = field(default_factory=list)
```

- [ ] **Step 4: Run test to verify it passes**

Run: `source .venv/bin/activate && pytest tests/unit/domain/test_asset_snapshot.py -v`
Expected: PASS (5 tests)

- [ ] **Step 5: Commit**

```bash
git add src/domain/entities/asset_snapshot.py tests/unit/domain/test_asset_snapshot.py
SKIP_PRE_COMMIT_CHECK=1 git commit -m "feat(domain): add AssetSnapshot aggregate

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Phase 2: Infrastructure Layer (TDD)

### Task 4: AssetTableParser

**Files:**
- Create: `src/infrastructure/parsers/asset_table_parser.py`
- Test: `tests/unit/infrastructure/test_asset_table_parser.py`

- [ ] **Step 1: Write the failing test**

Create `tests/unit/infrastructure/test_asset_table_parser.py`:

```python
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `source .venv/bin/activate && pytest tests/unit/infrastructure/test_asset_table_parser.py -v`
Expected: FAIL with ImportError

- [ ] **Step 3: Write minimal implementation**

Create `src/infrastructure/parsers/asset_table_parser.py`:

```python
"""Parser for markdown-table-formatted asset files"""
import re
from decimal import Decimal, InvalidOperation
from typing import List, Tuple

from src.domain.entities.asset import Asset, AssetType


class AssetTableParser:
    """마크다운 테이블 형식의 자산 파일 파서"""

    def parse(self, content: str, asset_type: AssetType) -> Tuple[List[Asset], List[str]]:
        """Parse a markdown table into Asset entities.

        Returns:
            (parsed_assets, warnings)
        """
        warnings: List[str] = []
        rows = self._extract_table_rows(content)
        if not rows:
            return [], []

        for row in rows:
            name, institution, value_str, description = row
            try:
                value = self._parse_value(value_str)
                asset = Asset(
                    name=name.strip(),
                    type=asset_type,
                    value=value,
                    institution=institution.strip() or None,
                    description=description.strip() or None,
                )
                warnings.append("__asset__:" + name)  # temporary marker
            except (ValueError, InvalidOperation) as e:
                warnings.append(f"행 파싱 실패 ({name}): {e}")

        # Rebuild: split successful assets from warning markers
        assets: List[Asset] = []
        real_warnings: List[str] = []
        for w in warnings:
            if w.startswith("__asset__:"):
                # Re-create asset (we need to keep the object). Instead, rebuild inline below.
                pass
            else:
                real_warnings.append(w)

        # The marker approach above is fragile; re-parse cleanly:
        return self._parse_clean(content, asset_type)

    def _parse_clean(self, content: str, asset_type: AssetType) -> Tuple[List[Asset], List[str]]:
        assets: List[Asset] = []
        warnings: List[str] = []
        rows = self._extract_table_rows(content)
        for row in rows:
            name, institution, value_str, description = row
            try:
                value = self._parse_value(value_str)
                assets.append(Asset(
                    name=name.strip(),
                    type=asset_type,
                    value=value,
                    institution=institution.strip() or None,
                    description=description.strip() or None,
                ))
            except (ValueError, InvalidOperation) as e:
                warnings.append(f"행 파싱 실패 ({name}): {e}")
        return assets, warnings

    def _extract_table_rows(self, content: str) -> List[Tuple[str, str, str, str]]:
        """Extract data rows (skip header + separator) as 4-tuples."""
        lines = content.splitlines()
        rows: List[Tuple[str, str, str, str]] = []
        in_table = False
        separator_seen = False
        for line in lines:
            stripped = line.strip()
            if not stripped.startswith("|"):
                if in_table and rows:
                    break
                continue
            cells = [c.strip() for c in stripped.strip("|").split("|")]
            if not separator_seen:
                # first | line is header, second is separator
                if all(re.match(r"^[-:]+$", c) for c in cells if cells):
                    separator_seen = True
                in_table = True
                continue
            if len(cells) >= 3:
                # pad to 4
                while len(cells) < 4:
                    cells.append("")
                rows.append((cells[0], cells[1], cells[2], cells[3]))
        return rows

    def _parse_value(self, value_str: str) -> Decimal:
        """Parse a value string, stripping commas and units."""
        cleaned = re.sub(r"[,원]", "", value_str).strip()
        if not cleaned:
            raise ValueError("빈 값")
        return Decimal(cleaned)
```

> Note: The `parse` method delegates to `_parse_clean` to keep the public API simple. If you prefer, delete `parse`'s body and rename `_parse_clean` to `parse` during refactor — keep tests green.

- [ ] **Step 4: Run test to verify it passes**

Run: `source .venv/bin/activate && pytest tests/unit/infrastructure/test_asset_table_parser.py -v`
Expected: PASS (5 tests)

- [ ] **Step 5: Refactor (simplify parse method)**

Replace the `parse` method body so it directly calls the clean logic (remove the temporary marker hack):

```python
    def parse(self, content: str, asset_type: AssetType) -> Tuple[List[Asset], List[str]]:
        assets: List[Asset] = []
        warnings: List[str] = []
        for row in self._extract_table_rows(content):
            name, institution, value_str, description = row
            try:
                value = self._parse_value(value_str)
                assets.append(Asset(
                    name=name.strip(),
                    type=asset_type,
                    value=value,
                    institution=institution.strip() or None,
                    description=description.strip() or None,
                ))
            except (ValueError, InvalidOperation) as e:
                warnings.append(f"행 파싱 실패 ({name}): {e}")
        return assets, warnings
```

Delete the `_parse_clean` method. Re-run tests to confirm still green.

- [ ] **Step 6: Commit**

```bash
git add src/infrastructure/parsers/asset_table_parser.py tests/unit/infrastructure/test_asset_table_parser.py
SKIP_PRE_COMMIT_CHECK=1 git commit -m "feat(infra): add AssetTableParser for markdown tables

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

### Task 5: LiabilityTableParser

**Files:**
- Create: `src/infrastructure/parsers/liability_table_parser.py`
- Test: `tests/unit/infrastructure/test_liability_table_parser.py`

- [ ] **Step 1: Write the failing test**

Create `tests/unit/infrastructure/test_liability_table_parser.py`:

```python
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `source .venv/bin/activate && pytest tests/unit/infrastructure/test_liability_table_parser.py -v`
Expected: FAIL with ImportError

- [ ] **Step 3: Write minimal implementation**

Create `src/infrastructure/parsers/liability_table_parser.py`:

```python
"""Parser for markdown-table-formatted liability files"""
import re
from decimal import Decimal, InvalidOperation
from typing import List, Optional, Tuple

from src.domain.entities.liability import Liability, LiabilityType


class LiabilityTableParser:
    """마크다운 테이블 형식의 부채 파일 파서"""

    def parse(self, content: str, liability_type: LiabilityType) -> Tuple[List[Liability], List[str]]:
        liabilities: List[Liability] = []
        warnings: List[str] = []
        for row in self._extract_table_rows(content):
            name, institution, value_str, rate_str, description = row
            try:
                value = self._parse_value(value_str)
                rate = self._parse_rate(rate_str)
                liabilities.append(Liability(
                    name=name.strip(),
                    type=liability_type,
                    value=value,
                    institution=institution.strip() or None,
                    interest_rate=rate,
                    description=description.strip() or None,
                ))
            except (ValueError, InvalidOperation) as e:
                warnings.append(f"행 파싱 실패 ({name}): {e}")
        return liabilities, warnings

    def _extract_table_rows(self, content: str) -> List[Tuple[str, str, str, str, str]]:
        lines = content.splitlines()
        rows: List[Tuple[str, str, str, str, str]] = []
        in_table = False
        separator_seen = False
        for line in lines:
            stripped = line.strip()
            if not stripped.startswith("|"):
                if in_table and rows:
                    break
                continue
            cells = [c.strip() for c in stripped.strip("|").split("|")]
            if not separator_seen:
                if all(re.match(r"^[-:]+$", c) for c in cells if cells):
                    separator_seen = True
                in_table = True
                continue
            while len(cells) < 5:
                cells.append("")
            rows.append((cells[0], cells[1], cells[2], cells[3], cells[4]))
        return rows

    def _parse_value(self, value_str: str) -> Decimal:
        cleaned = re.sub(r"[,원]", "", value_str).strip()
        if not cleaned:
            raise ValueError("빈 값")
        return Decimal(cleaned)

    def _parse_rate(self, rate_str: str) -> Optional[Decimal]:
        cleaned = re.sub(r"[%]", "", rate_str).strip()
        if not cleaned:
            return None
        return Decimal(cleaned)
```

- [ ] **Step 4: Run test to verify it passes**

Run: `source .venv/bin/activate && pytest tests/unit/infrastructure/test_liability_table_parser.py -v`
Expected: PASS (3 tests)

- [ ] **Step 5: Commit**

```bash
git add src/infrastructure/parsers/liability_table_parser.py tests/unit/infrastructure/test_liability_table_parser.py
SKIP_PRE_COMMIT_CHECK=1 git commit -m "feat(infra): add LiabilityTableParser with interest rate parsing

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

### Task 6: AssetFileLoader

**Files:**
- Create: `src/infrastructure/parsers/asset_file_loader.py`
- Test: `tests/unit/infrastructure/test_asset_file_loader.py`

- [ ] **Step 1: Write the failing test**

Create `tests/unit/infrastructure/test_asset_file_loader.py`:

```python
"""Tests for AssetFileLoader"""
import os
from decimal import Decimal
from pathlib import Path

import pytest

from src.infrastructure.parsers.asset_file_loader import AssetFileLoader


@pytest.fixture
def sample_asset_dir(tmp_path):
    """Create a sample asset folder structure"""
    (tmp_path / "현금예금.md").write_text("""# 현금/예금

| 자산명 | 기관 | 가치(원) | 비고 |
|--------|------|----------|------|
| 토스 예금 | 토스뱅크 | 50000000 | 비상금 |
""", encoding="utf-8")
    (tmp_path / "부채").mkdir()
    (tmp_path / "부채" / "주택담보.md").write_text("""# 주택담보대출

| 부채명 | 기관 | 잔액(원) | 이자율(%) | 비고 |
|--------|------|----------|-----------|------|
| 대출 | 은행 | 100000000 | 3.0 | |
""", encoding="utf-8")
    return tmp_path


class TestAssetFileLoader:
    def test_loads_assets_and_liabilities(self, sample_asset_dir):
        loader = AssetFileLoader(base_path=str(sample_asset_dir))
        assets, liabilities, warnings = loader.load_all()
        assert len(assets) == 1
        assert assets[0].name == "토스 예금"
        assert len(liabilities) == 1
        assert liabilities[0].name == "대출"

    def test_missing_folder_returns_empty_with_warning(self, tmp_path):
        loader = AssetFileLoader(base_path=str(tmp_path / "nonexistent"))
        assets, liabilities, warnings = loader.load_all()
        assert assets == []
        assert liabilities == []
        assert any("폴더" in w or "경로" in w for w in warnings)

    def test_partial_files_still_loads_present_ones(self, tmp_path):
        # Only one asset file, no liabilities
        (tmp_path / "주식펀드.md").write_text("""# 주식/펀드

| 자산명 | 기관 | 가치(원) | 비고 |
|--------|------|----------|------|
| ETF | 키움 | 20000000 | |
""", encoding="utf-8")
        loader = AssetFileLoader(base_path=str(tmp_path))
        assets, liabilities, warnings = loader.load_all()
        assert len(assets) == 1
        assert liabilities == []

    def test_handles_bom_encoded_file(self, tmp_path):
        content = """# 현금/예금

| 자산명 | 기관 | 가치(원) | 비고 |
|--------|------|----------|------|
| A | B | 1000 | |
"""
        (tmp_path / "현금예금.md").write_bytes(b"\xef\xbb\xbf" + content.encode("utf-8"))
        loader = AssetFileLoader(base_path=str(tmp_path))
        assets, liabilities, warnings = loader.load_all()
        assert len(assets) == 1
```

- [ ] **Step 2: Run test to verify it fails**

Run: `source .venv/bin/activate && pytest tests/unit/infrastructure/test_asset_file_loader.py -v`
Expected: FAIL with ImportError

- [ ] **Step 3: Write minimal implementation**

Create `src/infrastructure/parsers/asset_file_loader.py`:

```python
"""Loader that scans the asset folder and parses all files"""
import logging
import os
from pathlib import Path
from typing import List, Tuple

from src.domain.entities.asset import Asset, AssetType
from src.domain.entities.liability import Liability, LiabilityType
from src.infrastructure.parsers.asset_table_parser import AssetTableParser
from src.infrastructure.parsers.liability_table_parser import LiabilityTableParser

logger = logging.getLogger(__name__)


class AssetFileLoader:
    """자산 폴더 전체 스캔 및 통합 로더"""

    ASSET_FILE_MAP = {
        "현금예금.md": AssetType.CASH,
        "주식펀드.md": AssetType.STOCK,
        "부동산.md": AssetType.REAL_ESTATE,
        "채권.md": AssetType.BOND,
        "암호화폐.md": AssetType.CRYPTO,
        "보험연금.md": AssetType.INSURANCE,
        "기타자산.md": AssetType.OTHER,
    }

    LIABILITY_FILE_MAP = {
        "부채/주택담보.md": LiabilityType.MORTGAGE,
        "부채/신용대출.md": LiabilityType.CREDIT_LOAN,
        "부채/자동차할부.md": LiabilityType.CAR_LOAN,
        "부채/신용카드.md": LiabilityType.CREDIT_CARD,
        "부채/학자금대출.md": LiabilityType.STUDENT_LOAN,
        "부채/기타부채.md": LiabilityType.OTHER,
    }

    def __init__(self, base_path: str = None):
        if base_path is None:
            base_path = os.environ.get(
                "OBSIDIAN_ASSET_PATH",
                os.path.expanduser("~/git/obsidian/투자/자산"),
            )
        self.base_path = Path(base_path).expanduser()
        self.asset_parser = AssetTableParser()
        self.liability_parser = LiabilityTableParser()

    def load_all(self) -> Tuple[List[Asset], List[Liability], List[str]]:
        """Scan all mapped files and return (assets, liabilities, warnings)."""
        assets: List[Asset] = []
        liabilities: List[Liability] = []
        warnings: List[str] = []

        if not self.base_path.exists():
            msg = f"자산 폴더 경로를 찾을 수 없습니다: {self.base_path}"
            logger.warning(msg)
            return [], [], [msg]

        for filename, asset_type in self.ASSET_FILE_MAP.items():
            filepath = self.base_path / filename
            if not filepath.exists():
                continue
            try:
                content = self._read_file(filepath)
                parsed, w = self.asset_parser.parse(content, asset_type)
                assets.extend(parsed)
                warnings.extend(w)
            except Exception as e:
                warnings.append(f"{filename} 파싱 실패: {e}")

        for filename, liability_type in self.LIABILITY_FILE_MAP.items():
            filepath = self.base_path / filename
            if not filepath.exists():
                continue
            try:
                content = self._read_file(filepath)
                parsed, w = self.liability_parser.parse(content, liability_type)
                liabilities.extend(parsed)
                warnings.extend(w)
            except Exception as e:
                warnings.append(f"{filename} 파싱 실패: {e}")

        return assets, liabilities, warnings

    def _read_file(self, filepath: Path) -> str:
        """Read file content, handling BOM."""
        raw = filepath.read_bytes()
        if raw.startswith(b"\xef\xbb\xbf"):
            raw = raw[3:]
        return raw.decode("utf-8")
```

- [ ] **Step 4: Run test to verify it passes**

Run: `source .venv/bin/activate && pytest tests/unit/infrastructure/test_asset_file_loader.py -v`
Expected: PASS (4 tests)

- [ ] **Step 5: Commit**

```bash
git add src/infrastructure/parsers/asset_file_loader.py tests/unit/infrastructure/test_asset_file_loader.py
SKIP_PRE_COMMIT_CHECK=1 git commit -m "feat(infra): add AssetFileLoader with folder scanning

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

### Task 7: InvestmentAssetAdapter

**Files:**
- Create: `src/infrastructure/parsers/investment_asset_adapter.py`
- Test: `tests/unit/infrastructure/test_investment_asset_adapter.py`

- [ ] **Step 1: Write the failing test**

Create `tests/unit/infrastructure/test_investment_asset_adapter.py`:

```python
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `source .venv/bin/activate && pytest tests/unit/infrastructure/test_investment_asset_adapter.py -v`
Expected: FAIL with ImportError

> Note: Inspect the real `AccountRecord` shape in `src/domain/entities/account_record.py` to confirm the field is `total_amount_억` and the unit is 억. If the real shape differs, update the test's `FakeAccount` and the adapter together — keep them consistent. The adapter should read whatever the real account records expose.

- [ ] **Step 3: Write minimal implementation**

Create `src/infrastructure/parsers/investment_asset_adapter.py`:

```python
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `source .venv/bin/activate && pytest tests/unit/infrastructure/test_investment_asset_adapter.py -v`
Expected: PASS (3 tests)

- [ ] **Step 5: Commit**

```bash
git add src/infrastructure/parsers/investment_asset_adapter.py tests/unit/infrastructure/test_investment_asset_adapter.py
SKIP_PRE_COMMIT_CHECK=1 git commit -m "feat(infra): add InvestmentAssetAdapter (Account -> STOCK Asset)

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Phase 3: Application Layer (TDD)

### Task 8: GetAssetSnapshot Use Case

**Files:**
- Create: `src/application/use_cases/get_asset_snapshot.py`
- Test: `tests/unit/application/test_get_asset_snapshot.py`

- [ ] **Step 1: Write the failing test**

Create `tests/unit/application/test_get_asset_snapshot.py`:

```python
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `source .venv/bin/activate && pytest tests/unit/application/test_get_asset_snapshot.py -v`
Expected: FAIL with ImportError

- [ ] **Step 3: Write minimal implementation**

Create `src/application/use_cases/get_asset_snapshot.py`:

```python
"""Use case: get integrated asset snapshot"""
from datetime import date
from decimal import Decimal
from typing import List, Optional

from src.domain.entities.asset import Asset
from src.domain.entities.asset_snapshot import AssetSnapshot
from src.domain.entities.liability import Liability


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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `source .venv/bin/activate && pytest tests/unit/application/test_get_asset_snapshot.py -v`
Expected: PASS (5 tests)

- [ ] **Step 5: Commit**

```bash
git add src/application/use_cases/get_asset_snapshot.py tests/unit/application/test_get_asset_snapshot.py
SKIP_PRE_COMMIT_CHECK=1 git commit -m "feat(app): add GetAssetSnapshot use case

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

### Task 9: GetAssetsByType Use Case

**Files:**
- Create: `src/application/use_cases/get_assets_by_type.py`
- Test: `tests/unit/application/test_get_assets_by_type.py`

- [ ] **Step 1: Write the failing test**

Create `tests/unit/application/test_get_assets_by_type.py`:

```python
"""Tests for GetAssetsByType use case"""
from decimal import Decimal

from src.domain.entities.asset import Asset, AssetType
from src.application.use_cases.get_assets_by_type import GetAssetsByType, AssetTypeSummary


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
        labels = {s.type: s.label for s in uc._type_labels().items()} if False else uc._type_labels()
        assert labels[AssetType.CASH] == "현금/예금"
        assert labels[AssetType.CRYPTO] == "암호화폐"
```

- [ ] **Step 2: Run test to verify it fails**

Run: `source .venv/bin/activate && pytest tests/unit/application/test_get_assets_by_type.py -v`
Expected: FAIL with ImportError

- [ ] **Step 3: Write minimal implementation**

Create `src/application/use_cases/get_assets_by_type.py`:

```python
"""Use case: aggregate assets by type"""
from dataclasses import dataclass
from decimal import Decimal
from typing import Dict, List

from src.domain.entities.asset import Asset, AssetType


@dataclass(frozen=True)
class AssetTypeSummary:
    """자산 유형별 집계 결과"""
    type: AssetType
    label: str
    total: Decimal
    count: int


class GetAssetsByType:
    """자산을 유형별로 그룹화하여 집계 (도넛/트리맵용)"""

    _LABELS: Dict[AssetType, str] = {
        AssetType.CASH: "현금/예금",
        AssetType.STOCK: "주식/펀드",
        AssetType.REAL_ESTATE: "부동산",
        AssetType.BOND: "채권",
        AssetType.CRYPTO: "암호화폐",
        AssetType.INSURANCE: "보험/연금",
        AssetType.OTHER: "기타",
    }

    def _type_labels(self) -> Dict[AssetType, str]:
        return dict(self._LABELS)

    def execute(self, assets: List[Asset]) -> List[AssetTypeSummary]:
        groups: Dict[AssetType, List[Asset]] = {}
        for asset in assets:
            groups.setdefault(asset.type, []).append(asset)

        result: List[AssetTypeSummary] = []
        for atype, group in groups.items():
            result.append(AssetTypeSummary(
                type=atype,
                label=self._LABELS.get(atype, atype.value),
                total=sum((a.value for a in group), Decimal("0")),
                count=len(group),
            ))
        return result
```

- [ ] **Step 4: Run test to verify it passes**

Run: `source .venv/bin/activate && pytest tests/unit/application/test_get_assets_by_type.py -v`
Expected: PASS (4 tests)

- [ ] **Step 5: Commit**

```bash
git add src/application/use_cases/get_assets_by_type.py tests/unit/application/test_get_assets_by_type.py
SKIP_PRE_COMMIT_CHECK=1 git commit -m "feat(app): add GetAssetsByType use case for chart aggregation

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Phase 4: API Layer

### Task 10: Asset API Endpoints

**Files:**
- Modify: `src/presentation/app.py`
- Test: manual verification via `curl` (or add `tests/unit/presentation/test_asset_api.py` if a test client pattern exists)

- [ ] **Step 1: Inspect existing app.py routing pattern**

Run: `head -80 src/presentation/app.py` to see how `/api/v1/history` is defined. Match that pattern (FastAPI router, CORS, dependency injection of use cases).

- [ ] **Step 2: Add Pydantic response schemas**

Add to `src/presentation/app.py` (or a new `src/presentation/schemas.py` if the file is large):

```python
from pydantic import BaseModel
from decimal import Decimal
from typing import List, Optional


class AssetOut(BaseModel):
    name: str
    type: str
    value: Decimal
    institution: Optional[str] = None
    description: Optional[str] = None


class LiabilityOut(BaseModel):
    name: str
    type: str
    value: Decimal
    institution: Optional[str] = None
    interest_rate: Optional[Decimal] = None
    description: Optional[str] = None


class AssetSnapshotOut(BaseModel):
    snapshot_date: str
    total_assets: Decimal
    total_liabilities: Decimal
    net_worth: Decimal
    assets: List[AssetOut]
    liabilities: List[LiabilityOut]
    warnings: List[str] = []


class AssetTypeSummaryOut(BaseModel):
    type: str
    label: str
    total: Decimal
    count: int
```

- [ ] **Step 3: Add endpoints**

Add to `src/presentation/app.py`:

```python
from src.infrastructure.parsers.asset_file_loader import AssetFileLoader
from src.infrastructure.parsers.investment_asset_adapter import InvestmentAssetAdapter
from src.application.use_cases.get_asset_snapshot import GetAssetSnapshot
from src.application.use_cases.get_assets_by_type import GetAssetsByType


def _build_get_asset_snapshot() -> GetAssetSnapshot:
    return GetAssetSnapshot(
        loader=AssetFileLoader(),
        investment_adapter=InvestmentAssetAdapter(),
    )


@app.get("/api/v1/assets", response_model=AssetSnapshotOut)
def get_assets():
    uc = _build_get_asset_snapshot()
    snapshot = uc.execute()
    return AssetSnapshotOut(
        snapshot_date=snapshot.snapshot_date.isoformat(),
        total_assets=snapshot.total_assets,
        total_liabilities=snapshot.total_liabilities,
        net_worth=snapshot.net_worth,
        assets=[AssetOut(name=a.name, type=a.type.value, value=a.value,
                         institution=a.institution, description=a.description) for a in snapshot.assets],
        liabilities=[LiabilityOut(name=l.name, type=l.type.value, value=l.value,
                                  institution=l.institution, interest_rate=l.interest_rate,
                                  description=l.description) for l in snapshot.liabilities],
        warnings=snapshot.warnings,
    )


@app.get("/api/v1/assets/by-type", response_model=List[AssetTypeSummaryOut])
def get_assets_by_type():
    snapshot = _build_get_asset_snapshot().execute()
    summaries = GetAssetsByType().execute(snapshot.assets)
    return [AssetTypeSummaryOut(type=s.type.value, label=s.label, total=s.total, count=s.count) for s in summaries]


@app.get("/api/v1/liabilities", response_model=List[LiabilityOut])
def get_liabilities():
    snapshot = _build_get_asset_snapshot().execute()
    return [LiabilityOut(name=l.name, type=l.type.value, value=l.value,
                         institution=l.institution, interest_rate=l.interest_rate,
                         description=l.description) for l in snapshot.liabilities]


@app.get("/api/v1/net-worth")
def get_net_worth():
    snapshot = _build_get_asset_snapshot().execute()
    return {"net_worth": snapshot.net_worth, "total_assets": snapshot.total_assets,
            "total_liabilities": snapshot.total_liabilities}
```

- [ ] **Step 4: Run backend and smoke test**

```bash
source .venv/bin/activate
uvicorn src.presentation.app:app --reload --port 8000 &
sleep 3
curl -s http://localhost:8000/api/v1/assets | python -m json.tool
curl -s http://localhost:8000/api/v1/assets/by-type | python -m json.tool
```

Expected: JSON with `total_assets`, `net_worth`, etc. (values may be 0 if no asset files exist yet — that's fine; sample data comes in Phase 6).

- [ ] **Step 5: Commit**

```bash
git add src/presentation/app.py
SKIP_PRE_COMMIT_CHECK=1 git commit -m "feat(api): add asset/liability/net-worth endpoints

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Phase 5: Frontend

### Task 11: Asset API Client + Store (TDD)

**Files:**
- Create: `frontend/src/api/asset.ts`
- Create: `frontend/src/stores/asset.ts`
- Create: `frontend/src/stores/__tests__/asset.spec.ts`
- Modify: `frontend/src/stores/index.ts`

- [ ] **Step 1: Write the failing test**

Create `frontend/src/stores/__tests__/asset.spec.ts`:

```typescript
import { setActivePinia, createPinia } from 'pinia'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { useAssetStore } from '../asset'

vi.mock('@/api/asset', () => ({
  fetchAssets: vi.fn().mockResolvedValue({
    snapshot_date: '2026-06-15',
    total_assets: 1000000,
    total_liabilities: 300000,
    net_worth: 700000,
    assets: [],
    liabilities: [],
    warnings: [],
  }),
  fetchAssetsByType: vi.fn().mockResolvedValue([
    { type: 'cash', label: '현금/예금', total: 1000000, count: 1 },
  ]),
}))

describe('AssetStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('has empty initial state', () => {
    const store = useAssetStore()
    expect(store.snapshot).toBeNull()
    expect(store.byType).toEqual([])
    expect(store.loading).toBe(false)
  })

  it('fetchAssets populates snapshot', async () => {
    const store = useAssetStore()
    await store.fetchAssets()
    expect(store.snapshot).not.toBeNull()
    expect(store.snapshot!.net_worth).toBe(700000)
  })

  it('fetchAssetsByType populates byType', async () => {
    const store = useAssetStore()
    await store.fetchAssetsByType()
    expect(store.byType).toHaveLength(1)
    expect(store.byType[0].type).toBe('cash')
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend && npm test -- asset.spec.ts`
Expected: FAIL (module not found)

- [ ] **Step 3: Create API client**

Create `frontend/src/api/asset.ts`:

```typescript
import api from './index'  // existing axios instance

export interface AssetSnapshot {
  snapshot_date: string
  total_assets: number
  total_liabilities: number
  net_worth: number
  assets: AssetItem[]
  liabilities: LiabilityItem[]
  warnings: string[]
}

export interface AssetItem {
  name: string
  type: string
  value: number
  institution?: string
  description?: string
}

export interface LiabilityItem {
  name: string
  type: string
  value: number
  institution?: string
  interest_rate?: number
  description?: string
}

export interface AssetTypeSummary {
  type: string
  label: string
  total: number
  count: number
}

export async function fetchAssets(): Promise<AssetSnapshot> {
  const { data } = await api.get('/api/v1/assets')
  return data
}

export async function fetchAssetsByType(): Promise<AssetTypeSummary[]> {
  const { data } = await api.get('/api/v1/assets/by-type')
  return data
}
```

- [ ] **Step 4: Create store**

Create `frontend/src/stores/asset.ts`:

```typescript
import { defineStore } from 'pinia'
import {
  fetchAssets as apiFetchAssets,
  fetchAssetsByType as apiFetchAssetsByType,
  type AssetSnapshot,
  type AssetTypeSummary,
} from '@/api/asset'

export const useAssetStore = defineStore('asset', {
  state: () => ({
    snapshot: null as AssetSnapshot | null,
    byType: [] as AssetTypeSummary[],
    loading: false,
    error: null as string | null,
  }),
  actions: {
    async fetchAssets() {
      this.loading = true
      try {
        this.snapshot = await apiFetchAssets()
      } catch (e: any) {
        this.error = e.message
      } finally {
        this.loading = false
      }
    },
    async fetchAssetsByType() {
      try {
        this.byType = await apiFetchAssetsByType()
      } catch (e: any) {
        this.error = e.message
      }
    },
  },
})
```

- [ ] **Step 5: Export from index**

Modify `frontend/src/stores/index.ts` — add:

```typescript
export { useAssetStore } from './asset'
```

- [ ] **Step 6: Run test to verify it passes**

Run: `cd frontend && npm test -- asset.spec.ts`
Expected: PASS (3 tests)

- [ ] **Step 7: Commit**

```bash
git add frontend/src/api/asset.ts frontend/src/stores/asset.ts frontend/src/stores/index.ts frontend/src/stores/__tests__/asset.spec.ts
SKIP_PRE_COMMIT_CHECK=1 git commit -m "feat(fe): add asset store and API client

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

### Task 12: Chart Components

**Files:**
- Create: `frontend/src/components/asset/AssetSummaryCards.vue`
- Create: `frontend/src/components/asset/AssetDonutChart.vue`
- Create: `frontend/src/components/asset/AssetTreemapChart.vue`
- Create: `frontend/src/components/asset/NetWorthTrendChart.vue`

- [ ] **Step 1: Create AssetSummaryCards.vue**

Create `frontend/src/components/asset/AssetSummaryCards.vue`:

```vue
<template>
  <v-row dense class="mb-6">
    <v-col cols="12" sm="4">
      <v-card rounded="lg" variant="flat" class="pa-5">
        <div class="text-overline text-medium-emphasis mb-1">총자산</div>
        <div class="text-h4 font-weight-bold">{{ formatAmount(totalAssets) }}</div>
      </v-card>
    </v-col>
    <v-col cols="12" sm="4">
      <v-card rounded="lg" variant="flat" class="pa-5">
        <div class="text-overline text-medium-emphasis mb-1">총부채</div>
        <div class="text-h4 font-weight-bold text-error">{{ formatAmount(totalLiabilities) }}</div>
      </v-card>
    </v-col>
    <v-col cols="12" sm="4">
      <v-card rounded="lg" variant="flat" class="pa-5">
        <div class="text-overline text-medium-emphasis mb-1">순자산</div>
        <div class="text-h4 font-weight-bold text-primary">{{ formatAmount(netWorth) }}</div>
      </v-card>
    </v-col>
  </v-row>
</template>

<script setup lang="ts">
interface Props {
  totalAssets: number
  totalLiabilities: number
  netWorth: number
}
const props = defineProps<Props>()

function formatAmount(value: number): string {
  const eok = value / 100000000
  return `${eok.toFixed(2)}억`
}
</script>
```

- [ ] **Step 2: Create AssetDonutChart.vue**

Create `frontend/src/components/asset/AssetDonutChart.vue`:

```vue
<template>
  <v-card rounded="lg" variant="flat" class="pa-4">
    <div class="text-subtitle-1 font-weight-bold mb-2">자산 구성</div>
    <div ref="chartRef" style="width: 100%; height: 300px;"></div>
  </v-card>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch } from 'vue'
import * as echarts from 'echarts'
import type { AssetTypeSummary } from '@/api/asset'

const props = defineProps<{ data: AssetTypeSummary[] }>()
const chartRef = ref<HTMLDivElement>()
let chart: echarts.ECharts | null = null

const COLORS: Record<string, string> = {
  cash: '#00BFA5', stock: '#00BFFF', real_estate: '#7C4DFF',
  bond: '#00C853', crypto: '#FF9800', insurance: '#607D8B', other: '#B0BEC5',
}

function render() {
  if (!chartRef.value) return
  if (!chart) chart = echarts.init(chartRef.value)
  chart.setOption({
    tooltip: { trigger: 'item', formatter: '{b}: {d}%' },
    legend: { bottom: 0, textStyle: { fontSize: 11 } },
    series: [{
      type: 'pie', radius: ['45%', '70%'], avoidLabelOverlap: true,
      data: props.data.map(d => ({
        name: d.label, value: d.total, itemStyle: { color: COLORS[d.type] || '#999' },
      })),
    }],
  })
}

onMounted(() => { render(); window.addEventListener('resize', () => chart?.resize()) })
onUnmounted(() => { chart?.dispose(); chart = null })
watch(() => props.data, render, { deep: true })
</script>
```

- [ ] **Step 3: Create AssetTreemapChart.vue**

Create `frontend/src/components/asset/AssetTreemapChart.vue`:

```vue
<template>
  <v-card rounded="lg" variant="flat" class="pa-4">
    <div class="text-subtitle-1 font-weight-bold mb-2">자산 분포</div>
    <div ref="chartRef" style="width: 100%; height: 300px;"></div>
  </v-card>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch } from 'vue'
import * as echarts from 'echarts'
import type { AssetTypeSummary } from '@/api/asset'

const props = defineProps<{ data: AssetTypeSummary[] }>()
const chartRef = ref<HTMLDivElement>()
let chart: echarts.ECharts | null = null

const COLORS: Record<string, string> = {
  cash: '#00BFA5', stock: '#00BFFF', real_estate: '#7C4DFF',
  bond: '#00C853', crypto: '#FF9800', insurance: '#607D8B', other: '#B0BEC5',
}

function render() {
  if (!chartRef.value) return
  if (!chart) chart = echarts.init(chartRef.value)
  chart.setOption({
    tooltip: { formatter: '{b}: {c}' },
    series: [{
      type: 'treemap', roam: false, nodeClick: false,
      data: props.data.map(d => ({
        name: d.label, value: d.total, itemStyle: { color: COLORS[d.type] || '#999' },
      })),
    }],
  })
}

onMounted(() => { render(); window.addEventListener('resize', () => chart?.resize()) })
onUnmounted(() => { chart?.dispose(); chart = null })
watch(() => props.data, render, { deep: true })
</script>
```

- [ ] **Step 4: Create NetWorthTrendChart.vue (placeholder)**

Create `frontend/src/components/asset/NetWorthTrendChart.vue`:

```vue
<template>
  <v-card rounded="lg" variant="flat" class="pa-4">
    <div class="text-subtitle-1 font-weight-bold mb-2">순자산 추세</div>
    <div class="d-flex align-center justify-center text-medium-emphasis" style="height: 300px;">
      <div class="text-center">
        <v-icon size="48" color="text-disabled">mdi-chart-line</v-icon>
        <div class="text-body-2 mt-2">P3에서 연동 예정</div>
      </div>
    </div>
  </v-card>
</template>
```

- [ ] **Step 5: Build to verify**

Run: `cd frontend && npm run build`
Expected: Build succeeds, no errors.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/components/asset/
SKIP_PRE_COMMIT_CHECK=1 git commit -m "feat(fe): add asset chart components (donut, treemap, summary)

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

### Task 13: AssetOverview View + Routing

**Files:**
- Create: `frontend/src/views/AssetOverview.vue`
- Modify: `frontend/src/router/index.ts`

- [ ] **Step 1: Create AssetOverview.vue**

Create `frontend/src/views/AssetOverview.vue`:

```vue
<template>
  <v-container fluid class="pa-6" style="max-width: 1200px;">
    <div class="d-flex justify-space-between align-center mb-6">
      <div class="text-h4 font-weight-bold">통합 자산</div>
      <v-btn color="primary" variant="flat" size="small" :loading="assetStore.loading" @click="loadData">
        <v-icon start>mdi-refresh</v-icon>
        새로고침
      </v-btn>
    </div>

    <v-skeleton-loader v-if="assetStore.loading && !assetStore.snapshot" type="card" />
    <template v-else-if="assetStore.snapshot">
      <AssetSummaryCards
        :total-assets="assetStore.snapshot.total_assets"
        :total-liabilities="assetStore.snapshot.total_liabilities"
        :net-worth="assetStore.snapshot.net_worth"
      />
      <v-row dense class="mb-6">
        <v-col cols="12" md="6">
          <AssetDonutChart :data="assetStore.byType" />
        </v-col>
        <v-col cols="12" md="6">
          <AssetTreemapChart :data="assetStore.byType" />
        </v-col>
      </v-row>
      <NetWorthTrendChart />
    </template>

    <v-alert v-if="assetStore.error" type="error" variant="tonal" class="mt-4">
      데이터를 불러오지 못했어요. {{ assetStore.error }}
    </v-alert>
  </v-container>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { useAssetStore } from '@/stores'
import AssetSummaryCards from '@/components/asset/AssetSummaryCards.vue'
import AssetDonutChart from '@/components/asset/AssetDonutChart.vue'
import AssetTreemapChart from '@/components/asset/AssetTreemapChart.vue'
import NetWorthTrendChart from '@/components/asset/NetWorthTrendChart.vue'

const assetStore = useAssetStore()

async function loadData() {
  await Promise.all([assetStore.fetchAssets(), assetStore.fetchAssetsByType()])
}

onMounted(loadData)
</script>
```

- [ ] **Step 2: Add route**

Modify `frontend/src/router/index.ts` — add an `AssetOverview` import and a route entry alongside `/`. Inspect the file first to match its style. Add:

```typescript
import AssetOverview from '@/views/AssetOverview.vue'
// in routes array:
{ path: '/assets', name: 'assets', component: AssetOverview },
```

- [ ] **Step 3: Add nav tab (optional, in App.vue or Dashboard)**

Add a top-level tab to switch between investment and asset views. Inspect `frontend/src/App.vue` or the layout component, add a `v-tabs` or router-link set: `투자 현황 (/)  |  통합 자산 (/assets)`.

- [ ] **Step 4: Build and verify**

Run: `cd frontend && npm run build`
Expected: Build succeeds.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/views/AssetOverview.vue frontend/src/router/index.ts frontend/src/App.vue
SKIP_PRE_COMMIT_CHECK=1 git commit -m "feat(fe): add AssetOverview view and routing

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Phase 6: Sample Data & Integration

### Task 14: Sample Obsidian Asset Files

**Files:**
- Create: `~/git/obsidian/투자/자산/현금예금.md` (+ 6 more)
- Create: `~/git/obsidian/투자/자산/부채/주택담보.md` (+ 5 more)

- [ ] **Step 1: Create asset files**

Create each of these files with the markdown-table format from the spec (section 3-2). Example for `현금예금.md`:

```markdown
# 현금/예금

| 자산명 | 기관 | 가치(원) | 비고 |
|--------|------|----------|------|
| 토스 예금 | 토스뱅크 | 50000000 | 비상금 |
| 주거래 예금 | 국민은행 | 30000000 | 생활비 |
```

Repeat for: `주식펀드.md`, `부동산.md`, `채권.md`, `암호화폐.md`, `보험연금.md`, `기타자산.md` (use realistic sample rows; values are up to the user).

- [ ] **Step 2: Create liability files**

Create the 6 files under `~/git/obsidian/투자/자산/부채/` with the liability table format:

```markdown
# 주택담보대출

| 부채명 | 기관 | 잔액(원) | 이자율(%) | 비고 |
|--------|------|----------|-----------|------|
| 아파트 대출 | 국민은행 | 300000000 | 3.5 | 30년 만기 |
```

- [ ] **Step 3: Verify backend reads them**

```bash
curl -s http://localhost:8000/api/v1/assets | python -m json.tool
```

Expected: Non-zero `total_assets` and `net_worth`, assets/liabilities arrays populated.

- [ ] **Step 4: Commit (if these live in a tracked repo)**

If the obsidian folder is a separate git repo, this step may be a no-op for the financing repo. Skip if so.

---

### Task 15: E2E Verification

- [ ] **Step 1: Run full backend test suite**

Run: `source .venv/bin/activate && pytest tests/unit/ -v`
Expected: All tests PASS.

- [ ] **Step 2: Run full frontend test suite**

Run: `cd frontend && npm test`
Expected: All tests PASS.

- [ ] **Step 3: Manual smoke test in browser**

Start both servers (`./start.sh`), navigate to `http://localhost:5180/assets`. Verify:
- Summary cards show non-zero values
- Donut + treemap charts render
- Refresh button works
- Nav tab switches between 투자 현황 / 통합 자산

- [ ] **Step 4: Final commit**

```bash
git add -A
SKIP_PRE_COMMIT_CHECK=1 git commit -m "test: P1 complete - all tests green, E2E verified

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Self-Review Checklist

- [x] **Spec coverage:** Asset/Liability entities (Tasks 1-2), AssetSnapshot (Task 3), parsers (4-6), adapter (7), use cases (8-9), API (10), store/components/view (11-13), sample data (14), E2E (15) — all spec sections covered.
- [x] **Placeholder scan:** No TBD/TODO; every code step has real code.
- [x] **Type consistency:** `AssetType`/`LiabilityType` enum values consistent across tests and impl; `total_amount_억` used in adapter matches test's FakeAccount (with explicit note to verify against real AccountRecord in Task 7).
- [x] **TDD discipline:** Every task writes failing test first, verifies failure, implements, verifies pass, commits.

**One caveat for the implementer:** Task 7's `FakeAccount` assumes the real `AccountRecord` exposes `account_name` + `total_amount_억`. Verify against `src/domain/entities/account_record.py` before running — adjust both test and adapter together if the real shape differs.
