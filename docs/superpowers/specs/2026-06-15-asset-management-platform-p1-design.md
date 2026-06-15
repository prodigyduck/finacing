# Personal Asset Management Platform — P1 Design

**Date:** 2026-06-15
**Sub-project:** P1 — Asset Data Model & Integrated Overview
**Status:** Approved
**Parent:** Personal Asset Management Platform (7 sub-projects)

---

## Overview

기존 투자 대시보드를 **개인 자산 관리 플랫폼**으로 확장하는 첫 번째 하위 프로젝트입니다. P1은 자산/부채 데이터 모델을 확립하고, 통합 자산 현황을 시각화하는 대시보드를 구축합니다. 이는 이후 모든 하위 프로젝트(P2-P7)의 기반이 됩니다.

---

## Platform Strategy (전체 7개 하위 프로젝트)

### 데이터 소스 전략: 하이브리드
- **정적 자산** (현금, 부동산, 예금): Obsidian 마크다운 파일
- **동적 데이터** (주가, 환율): 외부 API (P2에서 구현)

### 하위 프로젝트 분해

| Phase | 프로젝트 | 핵심 산출물 |
|-------|---------|------------|
| Foundation | **P1** 자산 데이터 모델 & 통합 현황 | Asset/Liability 엔티티, 파서, 대시보드 |
| Foundation | P2 동적 데이터 통합 | API 클라이언트, 백그라운드 업데이터 |
| Analysis | P3 순자산 추적 & 분석 | 시계열 순자산, 추세 |
| Analysis | P4 자산 배분 & 리밸런싱 | 타겟 비율, 리밸런싱 제안 |
| Planning | P5 예산 & 지출 관리 | 카테고리, 예산 vs 실제 |
| Planning | P6 목표 관리 | 목표 설정, 진행 추적 |
| Insights | P7 인사이트 & 예측 | 예측 모델, 인사이트 |

### 의존성 흐름
```
P1 (자산/부채 모델) ──→ P3 (순자산) ──→ P4 (배분)
       │                    │               │
       └──→ P2 (동적 데이터) │               ↓
                            ↓          P7 (인사이트/예측)
                       P5 (예산) ──→ P6 (목표) ──┘
```

---

## 1. Architecture: 점진적 Clean Architecture 확장

기존 Clean Architecture와 `parser_chain.py` 패턴을 재활용하면서 점진적으로 확장합니다.

### 의존성 구조 (확장)
```
Presentation (app.py)
    ↓
Application (GetAssetSnapshot, GetAssetsByType)
    ↓
Domain (Asset, Liability, AssetSnapshot)
    ↑
Infrastructure (AssetTableParser, LiabilityTableParser, AssetFileLoader)
```

---

## 2. Domain Model

### 2-1. Asset Entity (신규)

**File:** `src/domain/entities/asset.py`

```python
from dataclasses import dataclass
from decimal import Decimal
from enum import Enum
from typing import Optional


class AssetType(Enum):
    """자산 유형 (표준 7종)"""
    CASH = "cash"                    # 현금/예금
    STOCK = "stock"                  # 주식/펀드
    REAL_ESTATE = "real_estate"      # 부동산
    BOND = "bond"                    # 채권
    CRYPTO = "crypto"                # 암호화폐
    INSURANCE = "insurance"          # 보험/연금
    OTHER = "other"                  # 기타


@dataclass(frozen=True)
class Asset:
    """자산 엔티티"""
    name: str
    type: AssetType
    value: Decimal                   # 현재 가치 (원화)
    institution: Optional[str] = None
    description: Optional[str] = None

    def __post_init__(self) -> None:
        if not self.name or not self.name.strip():
            raise ValueError("자산명은 비어있을 수 없습니다")
        if self.value < 0:
            raise ValueError("자산 가치는 음수일 수 없습니다")
```

### 2-2. Liability Entity (신규)

**File:** `src/domain/entities/liability.py`

```python
from dataclasses import dataclass
from decimal import Decimal
from enum import Enum
from typing import Optional


class LiabilityType(Enum):
    """부채 유형 (표준 6종)"""
    MORTGAGE = "mortgage"            # 주택담보대출
    CREDIT_LOAN = "credit_loan"      # 신용대출
    CAR_LOAN = "car_loan"            # 자동차할부
    CREDIT_CARD = "credit_card"      # 신용카드
    STUDENT_LOAN = "student_loan"    # 학자금대출
    OTHER = "other"


@dataclass(frozen=True)
class Liability:
    """부채 엔티티"""
    name: str
    type: LiabilityType
    value: Decimal                   # 남은 잔액 (원화)
    institution: Optional[str] = None
    interest_rate: Optional[Decimal] = None
    description: Optional[str] = None

    def __post_init__(self) -> None:
        if not self.name or not self.name.strip():
            raise ValueError("부채명은 비어있을 수 없습니다")
        if self.value < 0:
            raise ValueError("부채 잔액은 음수일 수 없습니다")
```

### 2-3. AssetSnapshot (집계)

```python
from dataclasses import dataclass, field
from datetime import date


@dataclass(frozen=True)
class AssetSnapshot:
    """통합 자산 스냅샷"""
    total_assets: Decimal
    total_liabilities: Decimal
    net_worth: Decimal               # = total_assets - total_liabilities
    assets: list[Asset]
    liabilities: list[Liability]
    snapshot_date: date
    warnings: list[str] = field(default_factory=list)  # 파싱 경고 (빈 리스트 기본값)
```

---

## 3. Data Source: Obsidian File Structure

### 3-0. 경로 설정

- **기본 경로:** `~/git/obsidian/투자/` (기존 `투자.md`와 동일 부모)
- **자산 폴더:** `~/git/obsidian/투자/자산/` (신규)
- **설정:** 환경 변수 `OBSIDIAN_ASSET_PATH`로 오버라이드 가능 (기본값 위 경로)
- **기존 `투자.md`:** `~/git/obsidian/투자/투자.md` 유지 (투자 시계열 데이터, `InvestmentAssetAdapter`가 읽음)

### 3-1. 폴더 구조

```
~/git/obsidian/투자/
├── 투자.md                    # 기존 (유지): 시계열 포트폴리오 가치
└── 자산/                      # 신규
    ├── 현금예금.md            # AssetType.CASH
    ├── 주식펀드.md            # AssetType.STOCK
    ├── 부동산.md              # AssetType.REAL_ESTATE
    ├── 채권.md                # AssetType.BOND
    ├── 암호화폐.md            # AssetType.CRYPTO
    ├── 보험연금.md            # AssetType.INSURANCE
    ├── 기타자산.md            # AssetType.OTHER
    └── 부채/
        ├── 주택담보.md        # LiabilityType.MORTGAGE
        ├── 신용대출.md        # LiabilityType.CREDIT_LOAN
        ├── 자동차할부.md      # LiabilityType.CAR_LOAN
        ├── 신용카드.md        # LiabilityType.CREDIT_CARD
        ├── 학자금대출.md      # LiabilityType.STUDENT_LOAN
        └── 기타부채.md        # LiabilityType.OTHER
```

### 3-2. Markdown Table Format

**자산 파일 (`현금예금.md`):**
```markdown
# 현금/예금

| 자산명 | 기관 | 가치(원) | 비고 |
|--------|------|----------|------|
| 토스 예금 | 토스뱅크 | 50000000 | 비상금 |
| 주거래 예금 | 국민은행 | 30000000 | 생활비 |
```

**부채 파일 (`주택담보.md`):**
```markdown
# 주택담보대출

| 부채명 | 기관 | 잔액(원) | 이자율(%) | 비고 |
|--------|------|----------|-----------|------|
| 아파트 대출 | 국민은행 | 300000000 | 3.5 | 30년 만기 |
```

### 3-3. 파일-타입 매핑

| 파일명 | 엔티티 타입 | Enum 값 |
|--------|------------|---------|
| 현금예금.md | Asset | CASH |
| 주식펀드.md | Asset | STOCK |
| 부동산.md | Asset | REAL_ESTATE |
| 채권.md | Asset | BOND |
| 암호화폐.md | Asset | CRYPTO |
| 보험연금.md | Asset | INSURANCE |
| 기타자산.md | Asset | OTHER |
| 부채/주택담보.md | Liability | MORTGAGE |
| 부채/신용대출.md | Liability | CREDIT_LOAN |
| 부채/자동차할부.md | Liability | CAR_LOAN |
| 부채/신용카드.md | Liability | CREDIT_CARD |
| 부채/학자금대출.md | Liability | STUDENT_LOAN |
| 부채/기타부채.md | Liability | OTHER |

---

## 4. Parser Design (parser_chain 확장)

### 4-1. AssetTableParser

**File:** `src/infrastructure/parsers/asset_parser.py`

```python
class AssetTableParser:
    """마크다운 테이블 형식의 자산 파일 파서"""

    EXPECTED_HEADERS = ["자산명", "기관", "가치", "비고"]

    def parse(self, content: str, asset_type: AssetType) -> tuple[list[Asset], list[str]]:
        """
        Returns:
            (parsed_assets, warnings)
        """
        # 1. 마크다운 테이블 추출
        # 2. 헤더 검증
        # 3. 데이터 행 파싱 → Asset 생성
        # 4. 파싱 실패 행은 warnings에 기록
```

### 4-2. LiabilityTableParser

**File:** `src/infrastructure/parsers/liability_parser.py`

```python
class LiabilityTableParser:
    """마크다운 테이블 형식의 부채 파일 파서"""

    EXPECTED_HEADERS = ["부채명", "기관", "잔액", "이자율", "비고"]

    def parse(self, content: str, liability_type: LiabilityType) -> tuple[list[Liability], list[str]]:
        ...
```

### 4-3. AssetFileLoader

**File:** `src/infrastructure/parsers/asset_file_loader.py`

```python
class AssetFileLoader:
    """자산 폴더 전체 스캔 및 통합 로더"""

    ASSET_FILE_MAP = {
        "현금예금.md": AssetType.CASH,
        "주식펀드.md": AssetType.STOCK,
        # ... (7종)
    }

    LIABILITY_FILE_MAP = {
        "부채/주택담보.md": LiabilityType.MORTGAGE,
        # ... (6종)
    }

    def load_all(self, base_path: Path) -> tuple[list[Asset], list[Liability], list[str]]:
        """
        Returns:
            (assets, liabilities, warnings)
        """
```

### 4-4. InvestmentAssetAdapter (기존 통합)

**File:** `src/infrastructure/parsers/investment_asset_adapter.py`

```python
class InvestmentAssetAdapter:
    """기존 투자.md 데이터 → Asset 변환 어댑터"""

    def to_assets(self, accounts: list[Account]) -> list[Asset]:
        """기존 계좌 데이터를 Asset(type=STOCK)로 변환"""
        ...
```

---

## 5. API Design

### 5-1. Endpoints

| Method | Endpoint | 설명 |
|--------|----------|------|
| GET | `/api/v1/assets` | 통합 자산 현황 (스냅샷) |
| GET | `/api/v1/assets/by-type` | 자산 유형별 집계 (도넛/트리맵용) |
| GET | `/api/v1/liabilities` | 부채 현황 |
| GET | `/api/v1/net-worth` | 순자산 요약 |
| GET | `/health` | 기존 헬스체크 (유지) |

### 5-2. Response Schemas

**`GET /api/v1/assets`:**
```json
{
  "snapshot_date": "2026-06-15",
  "total_assets": 850000000,
  "total_liabilities": 300000000,
  "net_worth": 550000000,
  "assets": [
    {
      "name": "토스 예금",
      "type": "cash",
      "value": 50000000,
      "institution": "토스뱅크",
      "description": "비상금"
    }
  ],
  "liabilities": [
    {
      "name": "아파트 대출",
      "type": "mortgage",
      "value": 300000000,
      "institution": "국민은행",
      "interest_rate": 3.5
    }
  ],
  "warnings": []
}
```

**`GET /api/v1/assets/by-type`:**
```json
{
  "by_type": [
    {"type": "cash", "total": 80000000, "count": 2, "label": "현금/예금"},
    {"type": "stock", "total": 200000000, "count": 5, "label": "주식/펀드"},
    {"type": "real_estate", "total": 500000000, "count": 1, "label": "부동산"},
    {"type": "bond", "total": 30000000, "count": 2, "label": "채권"},
    {"type": "crypto", "total": 10000000, "count": 3, "label": "암호화폐"},
    {"type": "insurance", "total": 20000000, "count": 1, "label": "보험/연금"},
    {"type": "other", "total": 10000000, "count": 1, "label": "기타"}
  ]
}
```

### 5-3. Use Cases

```python
# src/application/use_cases/get_asset_snapshot.py
class GetAssetSnapshot:
    def execute(self) -> AssetSnapshot:
        assets, liabilities, warnings = self.asset_file_loader.load_all(base_path)
        investment_assets = self.investment_adapter.to_assets(self.accounts)
        all_assets = assets + investment_assets

        total_assets = sum((a.value for a in all_assets), Decimal(0))
        total_liabilities = sum((l.value for l in liabilities), Decimal(0))

        return AssetSnapshot(
            total_assets=total_assets,
            total_liabilities=total_liabilities,
            net_worth=total_assets - total_liabilities,
            assets=all_assets,
            liabilities=liabilities,
            snapshot_date=date.today(),
            warnings=warnings,
        )

# src/application/use_cases/get_assets_by_type.py
class GetAssetsByType:
    def execute(self) -> list[AssetTypeSummary]:
        # 자산을 type별로 그룹화 → 집계
        ...
```

### 5-4. Error Responses

| 상황 | HTTP | 응답 |
|------|------|------|
| 자산 폴더 없음 | 200 | 빈 스냅샷 (모든 값 0, 빈 배열) |
| 개별 파일 파싱 실패 | 200 | 정상 파일만 포함, `warnings`에 실패 파일 기록 |
| 경로 접근 불가 | 500 | `{"detail": "자산 데이터 경로를 확인하세요"}` |

---

## 6. Dashboard UI Design

### 6-1. Main Layout (시각화 중심)

```
┌─────────────────────────────────────────────────────────┐
│ Portfolio      [투자 현황 | 통합 자산]  [Git Pull] [Refresh] │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐             │
│  │ 총자산   │  │ 총부채   │  │ 순자산   │             │
│  │ 8.50억   │  │ 3.00억   │  │ 5.50억   │             │
│  └──────────┘  └──────────┘  └──────────┘             │
│                                                         │
│  ┌─────────────────────┐  ┌─────────────────────┐     │
│  │  자산 구성 (도넛)   │  │  자산 분포(트리맵)  │     │
│  │      [Donut]        │  │     [Treemap]       │     │
│  └─────────────────────┘  └─────────────────────┘     │
│                                                         │
│  ┌─────────────────────────────────────────────────┐   │
│  │  순자산 추세 (P3 연동 예정)                      │   │
│  │           [Line Chart — placeholder]            │   │
│  └─────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────┘
```

### 6-2. New Components

```
frontend/src/components/asset/
├── AssetSummaryCards.vue       # 총자산/부채/순자산 카드
├── AssetDonutChart.vue         # 자산 유형별 도넛 차트
├── AssetTreemapChart.vue       # 자산 분포 트리맵
└── NetWorthTrendChart.vue      # 순자산 추세 (P3 자리)
```

### 6-3. New Store

```typescript
// frontend/src/stores/asset.ts
export const useAssetStore = defineStore('asset', {
  state: () => ({
    snapshot: null as AssetSnapshot | null,
    byType: [] as AssetByType[],
    loading: false,
    error: null as string | null,
  }),
  actions: {
    async fetchAssets() { /* GET /api/v1/assets */ },
    async fetchAssetsByType() { /* GET /api/v1/assets/by-type */ },
  },
})
```

### 6-4. New View & Routing

```
frontend/src/views/
├── Dashboard.vue        # 기존 투자 대시보드 (유지)
└── AssetOverview.vue    # 신규: 통합 자산 현황
```

상단 탭으로 `투자 현황 | 통합 자산` 전환 추가.

### 6-5. Toss Style & Color Palette

자산 유형별 색상:
| 유형 | 색상 | Hex |
|------|------|-----|
| 현금/예금 | 청록 | #00BFA5 |
| 주식/펀드 | 파랑 | #00BFFF |
| 부동산 | 보라 | #7C4DFF |
| 채권 | 초록 | #00C853 |
| 암호화폐 | 주황 | #FF9800 |
| 보험/연금 | 회색 | #607D8B |
| 기타 | 밝은 회색 | #B0BEC5 |

---

## 7. Error Handling & Edge Cases

| 시나리오 | 대응 |
|----------|------|
| 자산 폴더 미존재 | 빈 상태 UI + "자산 폴더를 생성하세요" 가이드 |
| 개별 파일 파싱 실패 | 해당 파일 건너뛰기, `warnings` 기록, UI 토스트 |
| 가치 0 또는 음수 | 자산 음수 불가(예외), 부채는 음수 불가, 0은 허용 |
| 통화 불일치 | P1은 원화 단일 통화, 해외자산은 P4+ |
| 중복 자산명 (동일 파일) | 마지막 값 우선 + 경고 |
| 파일 인코딩 | UTF-8 강제, BOM 허용 |
| 빈 테이블 | 빈 리스트 반환 (정상) |

---

## 8. Testing Strategy (TDD)

### 8-1. Domain Layer (pytest)

```python
# tests/unit/domain/test_asset.py
- Asset 생성 유효성 (빈 이름 → 예외, 음수 가치 → 예외)
- AssetType 매핑 정확성
- AssetSnapshot 순자산 계산 (자산 - 부채)
- 빈 스냅샷 (모두 0)

# tests/unit/domain/test_liability.py
- Liability 생성 유효성
- 이자율 옵션 처리
```

### 8-2. Infrastructure Layer (pytest)

```python
# tests/unit/infrastructure/test_asset_parser.py
- 마크다운 테이블 파싱 (헤더 + 데이터 행)
- 빈 테이블 → 빈 리스트
- 잘못된 포맷 → 빈 리스트 + 경고
- 가치 숫자 파싱 (콤마, 단위 처리)
- BOM 인코딩 처리

# tests/unit/infrastructure/test_liability_parser.py
- 이자율 파싱
- 부채 테이블 파싱

# tests/unit/infrastructure/test_asset_file_loader.py
- 폴더 스캔 → 파일-타입 매핑
- 일부 파일 누락 시 경고
- 부채 폴더 처리

# tests/unit/infrastructure/test_investment_adapter.py
- 기존 Account → Asset 변환
```

### 8-3. Application Layer (pytest)

```python
# tests/unit/application/test_get_asset_snapshot.py
- 빈 데이터 → 0 스냅샷
- 자산만 → 순자산 = 총자산
- 자산 + 부채 → 계산 정확성
- 투자 데이터 통합

# tests/unit/application/test_get_assets_by_type.py
- 타입별 그룹화
- 집계 정확성
```

### 8-4. Frontend (Vitest)

```typescript
// stores/asset.spec.ts: fetchAssets, 상태 관리
// AssetDonutChart.spec.ts: 데이터 → 차트 옵션 변환
// AssetSummaryCards.spec.ts: 값 포맷팅 (억 단위)
```

### 8-5. Integration (Playwright)

- 통합 자산 페이지 로드 → 차트 렌더링
- 빈 상태 UI 확인
- 투자/자산 탭 전환

---

## 9. Implementation Priority

### Phase 1: Domain (TDD)
1. `Asset` 엔티티 + 테스트
2. `Liability` 엔티티 + 테스트
3. `AssetSnapshot` + 테스트

### Phase 2: Infrastructure (TDD)
1. `AssetTableParser` + 테스트
2. `LiabilityTableParser` + 테스트
3. `AssetFileLoader` + 테스트
4. `InvestmentAssetAdapter` + 테스트

### Phase 3: Application (TDD)
1. `GetAssetSnapshot` use case + 테스트
2. `GetAssetsByType` use case + 테스트

### Phase 4: API
1. `/api/v1/assets` 엔드포인트
2. `/api/v1/assets/by-type` 엔드포인트
3. `/api/v1/liabilities`, `/api/v1/net-worth`

### Phase 5: Frontend (TDD)
1. `asset.ts` store + 테스트
2. `AssetSummaryCards` 컴포넌트
3. `AssetDonutChart` 컴포넌트
4. `AssetTreemapChart` 컴포넌트
5. `AssetOverview.vue` 뷰
6. 라우팅 + 탭 전환

### Phase 6: Sample Data & Integration
1. Obsidian 자산 폴더 샘플 데이터 생성
2. E2E 테스트
3. 통합 검증

---

## 10. Technical Constraints

- **Backend:** Python 3.11+ / FastAPI / Clean Architecture
- **Frontend:** Vue 3 / TypeScript / Vuetify / ECharts / Vite
- **Data:** Obsidian 마크다운 (UTF-8), 원화 단일 통화
- **Testing:** pytest (backend) + Vitest (frontend) + Playwright (E2E)
- **No database** (P1): 모든 데이터 파일 기반
- **No external API** (P1): 동적 데이터는 P2

---

## 11. Success Criteria

### Functional
✅ 7종 자산 + 6종 부채 데이터 모델링
✅ Obsidian 마크다운 테이블 파싱
✅ 통합 자산 현황 API 제공
✅ 도넛/트리맵/요약 카드 대시보드
✅ 기존 투자 데이터와 통합
✅ 투자/자산 탭 전환

### Non-functional
✅ 파싱 실패 시에도 부분 동작 (resilient)
✅ 빈 데이터 상태 처리
✅ 토스 스타일 UI 준수
✅ TDD: 모든 계층 테스트 커버

---

## 12. Open Questions

**None** — 모든 요구사항이 브레인스토밍 중 명확화됨.

---

**Document End**
