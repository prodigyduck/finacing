import datetime
import logging
import os
import asyncio
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from decimal import Decimal
from pathlib import Path
from typing import List, Optional

from fastapi import Depends, FastAPI, Header, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field, field_validator
from typing_extensions import TypedDict

from src.application.use_cases.analyze_history import AnalyzeHistory, ParserPort
from src.application.use_cases.analyze_accounts import AnalyzeAccounts
from src.application.use_cases.get_asset_snapshot import GetAssetSnapshot
from src.application.use_cases.get_assets_by_type import GetAssetsByType
from src.config.logging import configure_logging
from src.infrastructure.parsers.hybrid_parser import HybridParser
from src.infrastructure.parsers.asset_file_loader import AssetFileLoader
from src.infrastructure.parsers.expected_asset_writer import ExpectedAssetRow, upsert_expected_assets
from src.infrastructure.parsers.markdown_table_writer import (
    ASSET_HEADER,
    LIABILITY_HEADER,
    LiabilityRow,
    TableRow,
    delete_row as markdown_delete_row,
    upsert_rows,
)
from src.infrastructure.parsers.snapshot_history import append_snapshot, read_history
from src.infrastructure.git.vault_git import VaultGit
from src.infrastructure.parsers.investment_asset_adapter import InvestmentAssetAdapter

logger = logging.getLogger(__name__)

# --- Dependency Injection ---

def get_parser() -> ParserPort:
    """Factory function to create parser instance with hybrid support.

    Uses HybridParser which supports both simple and compound formats:
    - Simple: M.DD amount (e.g., 6.02 5.64)
    - Compound: M.DD amount1 + amount2 + ... (e.g., 6.04 4.31 + 0.47 + 0.86)
    """
    return HybridParser()


def get_analyze_use_case() -> AnalyzeHistory:
    """Factory function to create AnalyzeHistory with injected parser."""
    parser = get_parser()
    return AnalyzeHistory(parser=parser)


# Create instances
parser = get_parser()
analyze_use_case = get_analyze_use_case()

# Simple API key for local development (override with FINANCING_API_KEY env var)
API_KEY = os.environ.get("FINANCING_API_KEY", "local-dev-only")


async def verify_api_key(x_api_key: str = Header(...)):
    """Verify API key for write operations."""
    if x_api_key != API_KEY:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid API key")


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[FastAPI]:
    configure_logging()
    yield


# 프로덕션: 빌드된 프론트엔드 (없으면 API 전용으로 기동)
DIST_DIR = Path(__file__).resolve().parents[2] / "frontend" / "dist"

app = FastAPI(
    title="Financing API",
    description="Investment dashboard API — Obsidian-based portfolio tracking",
    version="2.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5180", "http://127.0.0.1:5180",
        # 상여계산기(sallary, Vite dev/preview)에서의 호출 허용
        "http://localhost:5173", "http://127.0.0.1:5173",
        "http://localhost:4173", "http://127.0.0.1:4173",
        "http://100.100.153.74:5173", "http://100.100.153.74:4173",
        "http://192.168.0.92:5173", "http://192.168.0.92:4173",
    ],
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1|100\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|prodigyduck[^:/]*)(:\d+)?$",
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT"],
    allow_headers=["*"],
)


# --- Schemas ---


class RawRecord(BaseModel):
    month: int
    day: int
    amount: str

    @field_validator("month")
    @classmethod
    def validate_month(cls, v: int) -> int:
        if not 1 <= v <= 12:
            raise ValueError("month must be 1-12")
        return v

    @field_validator("day")
    @classmethod
    def validate_day(cls, v: int, info) -> int:
        if not 1 <= v <= 31:
            raise ValueError("day must be 1-31")

        # Validate month-specific max day
        month = info.data.get("month")
        if month is not None:
            import calendar

            max_day = calendar.monthrange(2024, month)[1]  # Use leap year for safety
            if v > max_day:
                raise ValueError(f"day must be 1-{max_day} for month {month}")
        return v

    @field_validator("amount")
    @classmethod
    def validate_amount(cls, v: str) -> str:
        from decimal import InvalidOperation

        try:
            result = Decimal(v)
            if result < 0:
                raise ValueError("amount must be non-negative")
        except (ValueError, TypeError, InvalidOperation) as e:
            raise ValueError(f"amount must be a valid non-negative number: {v}") from e
        return str(result)  # Return normalized format


class RawDataRequest(BaseModel):
    year: int
    frontmatter: str
    records: list[RawRecord]


class AccountRecordRequest(BaseModel):
    """계좌별 형식 저장 요청"""
    date: str  # YYYY-MM-DD
    accounts: list[dict]  # List of {name: str, amount: str, holdings: list[str]}

    @field_validator("date")
    @classmethod
    def validate_date(cls, v: str) -> str:
        from datetime import datetime

        try:
            datetime.strptime(v, "%Y-%m-%d")
        except ValueError:
            raise ValueError("date must be in YYYY-MM-DD format")
        return v

    @field_validator("accounts")
    @classmethod
    def validate_accounts(cls, v: list) -> list:
        for acc in v:
            if not acc.get("name"):
                raise ValueError("account name is required")
            if not acc.get("amount"):
                raise ValueError("account amount is required")
        return v


class RootResponse(TypedDict):
    message: str
    version: str
    docs: str


class HealthResponse(TypedDict):
    status: str
    timestamp: str


@app.get("/")
async def root() -> RootResponse:
    index = DIST_DIR / "index.html"
    if index.is_file():
        return FileResponse(index)
    return {"message": "Financing API", "version": "2.0.0", "docs": "/docs"}


@app.get("/health")
async def health_check() -> HealthResponse:
    return {"status": "healthy", "timestamp": datetime.datetime.now().isoformat()}


@app.post("/api/v1/sync")
async def sync_vault():
    try:
        result = parser.pull()
        return {"status": "synced", "detail": result}
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Git pull failed: {str(e)}",
        ) from e


def _resolve_investment_filepath() -> Path:
    resolve_fn = getattr(parser, "resolve_filepath", None)
    if callable(resolve_fn):
        return resolve_fn()
    return parser.vault_path / parser.investment_file


def _build_account_history(snapshots: list) -> Optional[dict]:
    """계좌별 스냅샷(삼성/키움/토스 등)에서 계좌별 추이 시계열 데이터 생성"""
    multi_snapshots = [
        s for s in snapshots
        if not (len(s.accounts) == 1 and s.accounts[0].account_name == "총계좌")
    ]
    if not multi_snapshots:
        return None
    multi_snapshots.sort(key=lambda s: s.date)
    account_names: list[str] = []
    for s in multi_snapshots:
        for acc in s.accounts:
            if acc.account_name not in account_names:
                account_names.append(acc.account_name)
    colors = ["#3b82f6", "#10b981", "#8b5cf6", "#f59e0b", "#ef4444"]
    dates = [s.date.isoformat() for s in multi_snapshots]
    series = []
    for idx, name in enumerate(account_names):
        data = []
        for s in multi_snapshots:
            rec = s.get_account_record(name)
            data.append(float(rec.total_amount_억) if rec else 0.0)
        series.append({
            "name": name,
            "data": data,
            "color": colors[idx % len(colors)],
        })
    return {"dates": dates, "series": series}


@app.get("/api/v1/history")
async def get_history(year: Optional[int] = None, account: Optional[str] = None):
    try:
        parser.pull()

        # Parse with HybridParser (supports both simple and compound formats)
        history = parser.parse(year=year)
        base_result = analyze_use_case.execute(history)

        # 계좌별 분석 (복합 형식 M.DD a + b + c 또는 ### 계좌: 섹션이 있을 때)
        try:
            filepath = _resolve_investment_filepath()
            if filepath.exists():
                from src.infrastructure.parsers.account_parser import AccountParser

                text = filepath.read_text(encoding="utf-8")
                acc_parser = AccountParser()
                if acc_parser.can_parse(text):
                    snapshots = acc_parser.parse(text, year or datetime.date.today().year)
                    if snapshots:
                        latest_snap = max(snapshots, key=lambda s: s.date)
                        if not (len(latest_snap.accounts) == 1 and latest_snap.accounts[0].account_name == "총계좌"):
                            account_data = AnalyzeAccounts().execute(latest_snap)
                            base_result.update(account_data)
                            acc_hist = _build_account_history(snapshots)
                            if acc_hist:
                                base_result["account_history"] = acc_hist
        except Exception as acc_err:
            logger.warning("Account breakdown enrichment skipped: %s", acc_err)

        return base_result

    except FileNotFoundError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e)) from e
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to parse investment data: {str(e)}",
        ) from e


@app.get("/api/v1/raw-data")
async def get_raw_data(year: Optional[int] = None):
    try:
        return parser.read_raw(year=year)
    except FileNotFoundError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e)) from e
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to read raw data: {str(e)}",
        ) from e


@app.put("/api/v1/raw-data")
async def put_raw_data(
    request: RawDataRequest,
    commit: bool = Query(default=True, description="Git commit 여부"),
    x_api_key: str = Header(...),
):
    # Verify API key
    if x_api_key != API_KEY:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid API key")
    try:
        parser.write_raw(
            year=request.year,
            frontmatter=request.frontmatter,
            records=[r.model_dump() for r in request.records],
        )
        commit_hash = None
        if commit:
            commit_hash = parser.commit(
                f"Update investment data via Financing app ({len(request.records)} records)"
            )
        return {"status": "saved", "record_count": len(request.records), "commit": commit_hash}
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(e)) from e
    except FileNotFoundError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e)) from e
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to save raw data: {str(e)}",
        ) from e


@app.post("/api/v1/account-data")
async def save_account_data(
    request: AccountRecordRequest,
    commit: bool = Query(default=True, description="Git commit 여부"),
    x_api_key: str = Header(...),
):
    """계좌별 형식 데이터 저장 (기존 날짜가 있으면 교체)"""
    # Verify API key
    if x_api_key != API_KEY:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid API key")

    try:
        file_path = _resolve_investment_filepath()
        current_content = file_path.read_text(encoding="utf-8")
        lines = current_content.splitlines()

        # 기존 날짜 섹션 찾기 및 제거
        date_header = f"## {request.date}"
        filtered_lines = []
        skip_until_next_date = False

        for i, line in enumerate(lines):
            # 날짜 헤더 확인
            if line.startswith("## ") and line.strip() == date_header:
                skip_until_next_date = True
                continue

            # 다음 날짜 헤더를 만나면 skip 중단
            if skip_until_next_date and line.startswith("## "):
                skip_until_next_date = False

            # skip 중이 아니면 추가
            if not skip_until_next_date:
                filtered_lines.append(line)

        # Build account markdown
        account_markdown = [f"\n{date_header}", ""]
        for acc in request.accounts:
            account_markdown.append(f"### 계좌: {acc['name']}")
            account_markdown.append(f"총액: {acc['amount']}억")
            holdings = acc.get("holdings", [])
            if holdings and any(h.strip() for h in holdings):
                account_markdown.append(f"보유종목: {', '.join(holdings)}")
            else:
                account_markdown.append("보유종목:")
            account_markdown.append("")

        # Combine and write
        updated_content = "\n".join(filtered_lines + account_markdown)
        file_path.write_text(updated_content, encoding="utf-8")

        # Git commit if requested
        commit_hash = None
        if commit:
            commit_hash = parser.commit(
                f"Update account data for {request.date} ({len(request.accounts)} accounts)"
            )

        return {
            "status": "saved",
            "date": request.date,
            "account_count": len(request.accounts),
            "commit": commit_hash
        }

    except FileNotFoundError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e)) from e
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to save account data: {str(e)}",
        ) from e


@app.get("/api/v1/account-data")
async def get_account_data(date: str = Query(..., description="날짜 (YYYY-MM-DD)")):
    """특정 날짜의 계좌 데이터 조회"""
    try:
        file_path = _resolve_investment_filepath()
        content = file_path.read_text(encoding="utf-8")

        # 해당 날짜의 계좌 데이터 찾기
        date_header = f"## {date}"
        lines = content.splitlines()

        accounts = []
        in_target_section = False
        current_account = None

        for line in lines:
            # 날짜 헤더 확인
            if line.startswith("## ") and line.strip() == date_header:
                in_target_section = True
                continue

            # 다른 날짜 헤더를 만나면 중단
            if in_target_section and line.startswith("## ") and line.strip() != date_header:
                break

            # 계좌 헤더 확인
            if in_target_section and line.startswith("### 계좌:"):
                if current_account:
                    accounts.append(current_account)
                current_account = {"name": line.split(":", 1)[1].strip(), "amount": "", "holdings": []}
                continue

            # 총액 확인
            if in_target_section and current_account and "총액:" in line:
                current_account["amount"] = line.split(":", 1)[1].strip().replace("억", "")
                continue

            # 보유종목 확인
            if in_target_section and current_account and "보유종목:" in line:
                holdings_str = line.split(":", 1)[1].strip()
                if holdings_str:
                    current_account["holdings"] = [h.strip() for h in holdings_str.split(",")]
                else:
                    current_account["holdings"] = []
                continue

        # 마지막 계좌 추가
        if current_account:
            accounts.append(current_account)

        return {"date": date, "accounts": accounts}

    except FileNotFoundError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e)) from e
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to load account data: {str(e)}",
        ) from e


# --- Asset Management Endpoints ---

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
    assets: list[AssetOut]
    liabilities: list[LiabilityOut]
    warnings: list[str] = []


class AssetTypeSummaryOut(BaseModel):
    type: str
    label: str
    total: Decimal
    count: int


def get_asset_snapshot_use_case() -> GetAssetSnapshot:
    return GetAssetSnapshot(
        loader=AssetFileLoader(),
        investment_adapter=InvestmentAssetAdapter(),
    )


@app.get("/api/v1/assets", response_model=AssetSnapshotOut)
async def get_assets():
    """통합 자산 현황 스냅샷"""
    uc = get_asset_snapshot_use_case()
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


@app.get("/api/v1/assets/by-type", response_model=list[AssetTypeSummaryOut])
async def get_assets_by_type():
    """자산 유형별 집계 (도넛/트리맵 차트용)"""
    snapshot = get_asset_snapshot_use_case().execute()
    summaries = GetAssetsByType().execute(snapshot.assets)
    return [AssetTypeSummaryOut(type=s.type.value, label=s.label, total=s.total, count=s.count)
            for s in summaries]


class ExpectedAssetItemIn(BaseModel):
    name: str
    value: int = Field(ge=0)
    institution: str = "-"
    note: str = ""


class ExpectedAssetsIn(BaseModel):
    items: List[ExpectedAssetItemIn]


class AssetRowIn(BaseModel):
    name: str
    value: int = Field(ge=0)
    institution: str = "-"
    note: str = ""
    interest_rate: Optional[str] = None


class AssetRowsIn(BaseModel):
    rows: List[AssetRowIn]


class SyncResultOut(BaseModel):
    ok: bool
    detail: str
    committed: bool = False


# 화면 편집·외부 연동이 쓸 수 있는 파일 키 (AssetFileLoader 매핑과 동일)
ASSET_FILE_KEYS = {
    "현금예금": "현금예금.md",
    "주식펀드": "주식펀드.md",
    "부동산": "부동산.md",
    "채권": "채권.md",
    "암호화폐": "암호화폐.md",
    "보험연금": "보험연금.md",
    "기타자산": "기타자산.md",
}
LIABILITY_FILE_KEYS = {
    "신용대출": "부채/신용대출.md",
    "주택담보": "부채/주택담보.md",
    "자동차할부": "부채/자동차할부.md",
    "신용카드": "부채/신용카드.md",
    "학자금대출": "부채/학자금대출.md",
    "기타부채": "부채/기타부채.md",
}

# 변형 요청 전체 직렬화 — 파일·git 경쟁 방지
_mutation_lock = asyncio.Lock()


def _resolve_asset_file(file_key: str):
    """file_key → (파일경로, 테이블 헤더, 부채 여부). 모르는 키면 422."""
    if file_key in ASSET_FILE_KEYS:
        return AssetFileLoader().base_path / ASSET_FILE_KEYS[file_key], ASSET_HEADER, False
    if file_key in LIABILITY_FILE_KEYS:
        return AssetFileLoader().base_path / LIABILITY_FILE_KEYS[file_key], LIABILITY_HEADER, True
    raise HTTPException(status_code=422, detail=f"알 수 없는 파일 키: {file_key}")


def _after_mutation(trigger: str) -> SyncResultOut:
    """변형 성공 후처리 — 변동 이력 기록 + git 자동 커밋·푸시 (실패는 경고만)."""
    append_snapshot(AssetFileLoader().base_path, trigger=trigger)
    result = VaultGit().sync_and_commit(f"financing: {trigger} 갱신 (화면 편집)")
    return SyncResultOut(ok=result.ok, detail=result.detail, committed=result.committed)


@app.post("/api/v1/expected-assets", dependencies=[Depends(verify_api_key)])
async def reflect_expected_assets(payload: ExpectedAssetsIn):
    """예상 자산(상여계산기 등 외부 계산 결과)을 기타자산.md에 upsert"""
    loader = AssetFileLoader()
    rows = [ExpectedAssetRow(name=i.name, value=i.value, institution=i.institution, note=i.note)
            for i in payload.items]
    async with _mutation_lock:
        written = upsert_expected_assets(loader.base_path, rows)
        git = _after_mutation("기타자산") if written else SyncResultOut(ok=True, detail="변경 없음")
    return {"written": written, "git": git}


@app.put("/api/v1/assets/{file_key}", dependencies=[Depends(verify_api_key)])
async def upsert_asset_rows(file_key: str, payload: AssetRowsIn):
    """자산/부채 파일의 테이블 행 upsert (이름 기준) — 화면 편집용"""
    filepath, header, is_liability = _resolve_asset_file(file_key)
    rows = [
        LiabilityRow(name=r.name, institution=r.institution, value=r.value,
                     note=r.note, interest_rate=r.interest_rate or "")
        if is_liability
        else TableRow(name=r.name, institution=r.institution, value=r.value, note=r.note)
        for r in payload.rows
    ]
    async with _mutation_lock:
        written = upsert_rows(filepath, rows, header)
        git = _after_mutation(file_key) if written else SyncResultOut(ok=True, detail="변경 없음")
    return {"written": written, "git": git}


@app.delete("/api/v1/assets/{file_key}", dependencies=[Depends(verify_api_key)])
async def remove_asset_row(file_key: str, name: str = Query(...)):
    """행 삭제 (이름 기준)"""
    filepath, _, _ = _resolve_asset_file(file_key)
    async with _mutation_lock:
        deleted = markdown_delete_row(filepath, name)
        git = _after_mutation(file_key) if deleted else SyncResultOut(ok=True, detail="삭제 대상 없음")
    return {"deleted": deleted, "git": git}


@app.post("/api/v1/assets/sync", dependencies=[Depends(verify_api_key)])
async def sync_asset_vault():
    """수동 git 동기화 — 자동 푸시 실패 후 회복용 (원격 → 로컬 pull)"""
    result = VaultGit().pull_only()
    return {"git": SyncResultOut(ok=result.ok, detail=result.detail)}


@app.get("/api/v1/assets/history")
async def get_asset_history(limit: int = Query(365, ge=1, le=3650)):
    """자산 변동 이력 (변형 API 성공 시 자동 기록된 스냅샷)"""
    return read_history(AssetFileLoader().base_path, limit=limit)


@app.get("/api/v1/liabilities", response_model=list[LiabilityOut])
async def get_liabilities():
    """부채 현황"""
    snapshot = get_asset_snapshot_use_case().execute()
    return [LiabilityOut(name=l.name, type=l.type.value, value=l.value,
                         institution=l.institution, interest_rate=l.interest_rate,
                         description=l.description) for l in snapshot.liabilities]


@app.get("/api/v1/net-worth")
async def get_net_worth():
    """순자산 요약"""
    snapshot = get_asset_snapshot_use_case().execute()
    return {
        "net_worth": snapshot.net_worth,
        "total_assets": snapshot.total_assets,
        "total_liabilities": snapshot.total_liabilities,
    }


@app.get("/{full_path:path}", include_in_schema=False)
async def spa_fallback(full_path: str):
    """빌드된 프론트가 있으면 정적 자산/SPA 딥링크를 서빙, 아니면 404."""
    if not DIST_DIR.is_dir():
        raise HTTPException(status_code=404)
    if full_path.startswith(("api", "docs", "openapi.json", "redoc")):
        raise HTTPException(status_code=404)
    candidate = (DIST_DIR / full_path).resolve()
    if full_path and candidate.is_file() and str(candidate).startswith(str(DIST_DIR)):
        return FileResponse(candidate)
    index = DIST_DIR / "index.html"
    if index.is_file():
        return FileResponse(index)
    raise HTTPException(status_code=404)


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="127.0.0.1", port=8000, reload=False)
