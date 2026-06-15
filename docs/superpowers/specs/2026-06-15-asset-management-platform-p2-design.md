# Personal Asset Management Platform — P2 Design

**Date:** 2026-06-15
**Sub-project:** P2 — Dynamic Data Integration (Stock Prices)
**Status:** Approved
**Parent:** Personal Asset Management Platform (7 sub-projects)
**Depends on:** P1 (Asset Data Model & Integrated Overview) ✅

---

## Overview

P2는 P1의 정적 자산 가치에 **동적 주가 데이터**를 보강합니다. 무료 API(Yahoo Finance)를 우선 사용하고, 실패 시 크롤링으로 폴백하는 프로바이더 체인 패턴을 사용합니다. 백그라운드 스케줄러가 장중 1시간 주기로 가격을 자동 갱신합니다.

P2 범위는 **주식/펀드 현재가만** (암호화폐, 환율은 이후 단계).

---

## 1. Architecture: 프로바이더 체인 패턴

P1의 `parser_chain.py` 패턴과 일관된 체인 구조를 사용합니다.

```
PriceProviderChain
    ├── YahooFinanceProvider (1순위, 무료 API)
    │     └─ 실패 (timeout/429/파싱 오류) → None
    │         ↓
    └── CrawlingFallbackProvider (2순위, 크롤링)
          └─ 실패 → None
              ↓
          캐시 또는 이전 값 사용
```

### 의존성 구조 (확장)
```
Presentation (app.py)
    ↓
Application (GetPrice, GetEnrichedAssets)
    ↓
Domain (PriceQuote, SymbolMapping, PriceCache)
    ↑
Infrastructure (PriceProviderChain, YahooFinanceProvider,
               CrawlingFallbackProvider, SymbolMappingLoader,
               BackgroundPriceUpdater, PriceCacheStore)
```

---

## 2. Domain Model

### 2-1. PriceQuote Entity (신규)

**File:** `src/domain/entities/price_quote.py`

```python
from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal
from typing import Optional


@dataclass(frozen=True)
class PriceQuote:
    """주가 시세 엔티티"""
    symbol: str
    price: Decimal
    currency: str = "KRW"
    fetched_at: Optional[datetime] = None
    source: Optional[str] = None

    def __post_init__(self) -> None:
        if not self.symbol or not self.symbol.strip():
            raise ValueError("심볼은 비어있을 수 없습니다")
        if self.price < 0:
            raise ValueError("가격은 음수일 수 없습니다")
```

### 2-2. SymbolMapping Entity (신규)

**File:** `src/domain/entities/symbol_mapping.py`

```python
from dataclasses import dataclass
from typing import Optional


@dataclass(frozen=True)
class SymbolMapping:
    """자산명 → 심볼 매핑 엔티티"""
    asset_name: str
    symbol: str
    market: Optional[str] = None

    def __post_init__(self) -> None:
        if not self.asset_name or not self.asset_name.strip():
            raise ValueError("자산명은 비어있을 수 없습니다")
        if not self.symbol or not self.symbol.strip():
            raise ValueError("심볼은 비어있을 수 없습니다")
```

### 2-3. PriceCache Value Object (신규)

**File:** `src/domain/entities/price_cache.py`

```python
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from typing import Dict, Optional

from src.domain.entities.price_quote import PriceQuote


@dataclass
class PriceCache:
    """가격 캐시 (메모리)"""
    quotes: Dict[str, PriceQuote] = field(default_factory=dict)
    max_age: timedelta = timedelta(hours=1)

    def is_fresh(self, symbol: str, now: datetime) -> bool:
        quote = self.quotes.get(symbol)
        if not quote or not quote.fetched_at:
            return False
        return (now - quote.fetched_at) < self.max_age

    def get(self, symbol: str) -> Optional[PriceQuote]:
        return self.quotes.get(symbol)

    def set(self, quote: PriceQuote) -> None:
        self.quotes[quote.symbol] = quote
```

---

## 3. Data Source: Symbol Mapping

### 3-1. 매핑 파일 위치

**`~/git/obsidian/투자/자산/심볼매핑.md`:**

```markdown
# 심볼 매핑

| 자산명 | 심볼 | 시장 |
|--------|------|------|
| 삼성전자 | 005930.KS | KOSPI |
| 애플 | AAPL | NASDAQ |
| ARK ETF | ARKK | NASDAQ |
```

### 3-2. SymbolMappingLoader

**File:** `src/infrastructure/parsers/symbol_mapping_loader.py`

```python
class SymbolMappingLoader:
    """심볼매핑.md 파서 (P1 마크다운 테이블 패턴 재활용)"""

    def __init__(self, base_path: str = None):
        # OBSIDIAN_ASSET_PATH 하위 심볼매핑.md
        ...

    def load(self) -> List[SymbolMapping]:
        # 마크다운 테이블 파싱 → SymbolMapping 리스트
        ...
```

---

## 4. Provider Chain

### 4-1. PriceProvider Interface

**File:** `src/infrastructure/price_providers/base.py`

```python
from abc import ABC, abstractmethod
from typing import Optional


class PriceProvider(ABC):
    """가격 조회 프로바이더 인터페이스"""

    @abstractmethod
    def fetch(self, symbol: str) -> Optional[PriceQuote]:
        """단일 심볼 가격 조회. 실패 시 None."""
        ...

    def fetch_many(self, symbols: List[str]) -> Dict[str, PriceQuote]:
        """다중 심볼 배치 조회. 기본 구현은 fetch 반복."""
        result = {}
        for symbol in symbols:
            quote = self.fetch(symbol)
            if quote:
                result[symbol] = quote
        return result
```

### 4-2. YahooFinanceProvider

**File:** `src/infrastructure/price_providers/yahoo_provider.py`

```python
import urllib.request
import json
from datetime import datetime
from decimal import Decimal


class YahooFinanceProvider(PriceProvider):
    """Yahoo Finance 무료 API (비공식 쿼리 엔드포인트)"""

    BASE_URL = "https://query1.finance.yahoo.com/v8/finance/chart/{symbol}"
    TIMEOUT = 10

    def fetch(self, symbol: str) -> Optional[PriceQuote]:
        url = self.BASE_URL.format(symbol=symbol)
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        try:
            with urllib.request.urlopen(req, timeout=self.TIMEOUT) as resp:
                data = json.loads(resp.read())
            meta = data["chart"]["result"][0]["meta"]
            return PriceQuote(
                symbol=symbol,
                price=Decimal(str(meta["regularMarketPrice"])),
                currency=meta.get("currency", "KRW"),
                fetched_at=datetime.now(),
                source="yahoo",
            )
        except Exception:
            return None
```

### 4-3. CrawlingFallbackProvider

**File:** `src/infrastructure/price_providers/crawling_provider.py`

```python
class CrawlingFallbackProvider(PriceProvider):
    """크롤링 폴백 프로바이더"""

    def fetch(self, symbol: str) -> Optional[PriceQuote]:
        # 한국 주식 (.KS/.KQ): 네이버금융 크롤링
        # 미국 주식: Yahoo 웹페이지 크롤링
        # 실패 시 None
        ...
```

### 4-4. PriceProviderChain

**File:** `src/infrastructure/price_providers/price_provider_chain.py`

```python
class PriceProviderChain:
    """프로바이더 순차 시도 체인"""

    def __init__(self, providers: List[PriceProvider]):
        self.providers = providers

    def fetch(self, symbol: str) -> Optional[PriceQuote]:
        for provider in self.providers:
            quote = provider.fetch(symbol)
            if quote is not None:
                return quote
        return None

    def fetch_many(self, symbols: List[str]) -> Dict[str, PriceQuote]:
        result = {}
        for symbol in symbols:
            quote = self.fetch(symbol)
            if quote:
                result[symbol] = quote
        return result
```

---

## 5. Background Updater & Cache

### 5-1. BackgroundPriceUpdater

**File:** `src/infrastructure/scheduler/background_updater.py`

```python
from apscheduler.schedulers.background import BackgroundScheduler


class BackgroundPriceUpdater:
    """장중 1시간 주기 가격 업데이트"""

    def __init__(self, provider_chain, price_cache, symbol_loader, cache_store):
        self.provider_chain = provider_chain
        self.price_cache = price_cache
        self.symbol_loader = symbol_loader
        self.cache_store = cache_store
        self.scheduler = BackgroundScheduler()

    def start(self):
        self.scheduler.add_job(
            self.update_all,
            "cron",
            day_of_week="mon-fri",
            hour="9-15",
            minute=0,
        )
        self.scheduler.start()

    def update_all(self) -> int:
        """매핑된 모든 심볼 갱신. 갱신된 개수 반환."""
        if not self._is_market_open():
            return 0
        mappings = self.symbol_loader.load()
        updated = 0
        for mapping in mappings:
            quote = self.provider_chain.fetch(mapping.symbol)
            if quote:
                self.price_cache.set(quote)
                updated += 1
        self.cache_store.save(self.price_cache.quotes)
        return updated

    def stop(self):
        self.scheduler.shutdown()

    def _is_market_open(self) -> bool:
        """한국 주식장 운영 시간 (평일 09:00~15:30)"""
        now = datetime.now()
        if now.weekday() >= 5:
            return False
        if now.hour < 9 or now.hour > 15:
            return False
        if now.hour == 15 and now.minute > 30:
            return False
        return True
```

### 5-2. PriceCacheStore (영속화)

**File:** `src/infrastructure/storage/price_cache_store.py`

```python
class PriceCacheStore:
    """가격 캐시 JSON 영속화"""

    CACHE_FILE = "cache/prices.json"

    def save(self, quotes: Dict[str, PriceQuote]):
        # 메모리 캐시 → JSON
        ...

    def load(self) -> Dict[str, PriceQuote]:
        # JSON → 메모리 캐시 (시작 시 복원)
        # 손상 시 빈 딕셔너리
        ...
```

### 5-3. FastAPI lifespan 통합

```python
@asynccontextmanager
async def lifespan(app: FastAPI):
    configure_logging()
    price_cache = PriceCache()
    cache_store = PriceCacheStore()
    price_cache.quotes = cache_store.load()  # 시작 시 복원
    provider_chain = PriceProviderChain([
        YahooFinanceProvider(),
        CrawlingFallbackProvider(),
    ])
    updater = BackgroundPriceUpdater(provider_chain, price_cache, symbol_loader, cache_store)
    updater.start()
    app.state.price_cache = price_cache
    app.state.provider_chain = provider_chain
    app.state.price_updater = updater
    yield
    updater.stop()
```

---

## 6. API & Use Cases

### 6-1. Endpoints

| Method | Endpoint | 설명 |
|--------|----------|------|
| GET | `/api/v1/prices/{symbol}` | 단일 심볼 현재가 (캐시 우선) |
| GET | `/api/v1/prices` | 모든 매핑 심볼 가격 일괄 |
| POST | `/api/v1/prices/refresh` | 수동 갱신 트리거 |
| GET | `/api/v1/assets` | (P1 확장) 동적 가격 보강 |

### 6-2. Use Cases

```python
# src/application/use_cases/get_price.py
class GetPrice:
    def execute(self, symbol: str) -> Optional[PriceQuote]:
        now = datetime.now()
        if self.cache.is_fresh(symbol, now):
            return self.cache.get(symbol)
        quote = self.provider_chain.fetch(symbol)
        if quote:
            self.cache.set(quote)
        return quote

# src/application/use_cases/get_enriched_assets.py
class GetEnrichedAssets:
    def execute(self) -> AssetSnapshot:
        snapshot = self.get_asset_snapshot.execute()
        mappings = {m.asset_name: m for m in self.symbol_loader.load()}
        enriched = []
        for asset in snapshot.assets:
            mapping = mappings.get(asset.name)
            if mapping:
                quote = self.get_price.execute(mapping.symbol)
                if quote:
                    enriched.append(replace(asset, value=quote.price))
                    continue
            enriched.append(asset)
        # 새 스냅샷 재계산
        return AssetSnapshot(...)
```

### 6-3. Response Schemas

**`GET /api/v1/prices/{symbol}`:**
```json
{
  "symbol": "005930.KS",
  "price": 75000,
  "currency": "KRW",
  "fetched_at": "2026-06-15T14:30:00",
  "source": "yahoo",
  "cached": true
}
```

**`POST /api/v1/prices/refresh`:**
```json
{ "updated": 5, "reason": null }
```
또는 장외 시간:
```json
{ "updated": 0, "reason": "market_closed" }
```

### 6-4. Error Responses

| 상황 | HTTP | 응답 |
|------|------|------|
| 심볼 없음/조회 실패 | 200 | `{"price": null, "source": null}` |
| 매핑 파일 없음 | 200 | 빈 목록 |
| 장외 수동 갱신 | 200 | `{"updated": 0, "reason": "market_closed"}` |

---

## 7. Error Handling & Edge Cases

| 시나리오 | 대응 |
|----------|------|
| Yahoo API rate limit (429) | 즉시 크롤링 폴백 |
| 네트워크 타임아웃 (10초) | 해당 프로바이더 None → 다음 시도 |
| 심볼 미존재 | 캐시/이전 값 없으면 `price: null` |
| 크롤링 HTML 구조 변경 | 파싱 실패 → None, warnings 기록 |
| 장외 시간 수동 갱신 | `market_closed` (에러 아님) |
| 매핑 파일 없음 | 빈 매핑, P1 정적 가치 사용 |
| 캐시 파일 손상 | 무시, 빈 캐시로 시작 |

---

## 8. Testing Strategy (TDD)

### Domain Layer (pytest)
- `PriceQuote` 유효성 (빈 심볼, 음수 가격)
- `SymbolMapping` 유효성
- `PriceCache.is_fresh` 만료 판별, 인스턴스 독립성

### Infrastructure Layer (pytest, urllib 모킹)
- `YahooFinanceProvider.fetch` 성공
- `YahooFinanceProvider.fetch` 실패 → None (타임아웃/429)
- `CrawlingFallbackProvider.fetch` 성공/실패
- `PriceProviderChain` 순차 폴백
- `SymbolMappingLoader` 마크다운 파싱
- `PriceCacheStore` save/load 라운드트립, 손상 파일 처리
- `BackgroundPriceUpdater._is_market_open` 주말/장외 판별

### Application Layer (pytest)
- `GetPrice` 캐시 히트 (프로바이더 호출 없음)
- `GetPrice` 캐시 미스 → 프로바이더 호출
- `GetEnrichedAssets` 동적 가격 override

---

## 9. Implementation Priority

### Phase 1: Domain (TDD)
1. `PriceQuote` + 테스트
2. `SymbolMapping` + 테스트
3. `PriceCache` + 테스트

### Phase 2: Providers (TDD)
1. `PriceProvider` 인터페이스
2. `YahooFinanceProvider` + 테스트 (urllib 모킹)
3. `CrawlingFallbackProvider` + 테스트
4. `PriceProviderChain` + 테스트

### Phase 3: Loader & Cache Store (TDD)
1. `SymbolMappingLoader` + 테스트
2. `PriceCacheStore` + 테스트

### Phase 4: Scheduler
1. `BackgroundPriceUpdater` + 테스트
2. `_is_market_open` 테스트
3. lifespan 통합

### Phase 5: Application (TDD)
1. `GetPrice` + 테스트
2. `GetEnrichedAssets` + 테스트

### Phase 6: API
1. `/api/v1/prices/{symbol}`, `/prices`, `/prices/refresh` 엔드포인트
2. P1 `/assets` 가격 보강 통합

### Phase 7: Sample Data & E2E
1. `심볼매핑.md` 샘플 생성
2. 통합 테스트

---

## 10. Technical Constraints

- **의존성 추가:** `apscheduler` (백그라운드 스케줄러)
- **표준 라이브러리:** `urllib`, `json`, `decimal`, `datetime`
- **범위:** 주식/펀드만 (암호화폐/환율은 이후)
- **로컬 전용:** 외부 API 호출이지만 로컬 도구

---

## 11. Success Criteria

### Functional
✅ Yahoo Finance API로 주가 조회
✅ API 실패 시 크롤링 폴백
✅ 장중 1시간 주기 백그라운드 갱신
✅ 자산명 → 심볼 매핑 (Obsidian 관리)
✅ 캐시 영속화 (재시작 시 복원)
✅ P1 자산 현황에 동적 가격 보강

### Non-functional
✅ 프로바이더 교체/추가 용이 (체인 패턴)
✅ 장외 시간 불필요한 API 호출 없음
✅ 캐시로 API 호출 최소화
✅ TDD 전 계층 커버

---

**Document End**
