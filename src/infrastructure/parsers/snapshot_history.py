"""자산 변동 이력 — 투자/자산/이력.jsonl 스냅샷 기록·조회.

변형 API(행 편집·예상 자산 반영) 성공 시마다 1행 append한다.
이력.jsonl은 AssetFileLoader의 매핑 파일이 아니므로 자산 파싱에 영향 없다.
"""

import json
import logging
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List
from zoneinfo import ZoneInfo

from src.infrastructure.parsers.asset_file_loader import AssetFileLoader

logger = logging.getLogger(__name__)

HISTORY_FILENAME = "이력.jsonl"
KST = ZoneInfo("Asia/Seoul")


def _current_snapshot(asset_dir: Path) -> Dict:
    assets, liabilities, _ = AssetFileLoader(base_path=str(asset_dir)).load_all()
    by_type: Dict[str, int] = {}
    for a in assets:
        by_type[a.type.value] = by_type.get(a.type.value, 0) + int(a.value)
    total_assets = sum(by_type.values())
    total_liabilities = sum(int(l.value) for l in liabilities)
    return {
        "totalAssets": total_assets,
        "netWorth": total_assets - total_liabilities,
        "byType": by_type,
    }


def append_snapshot(asset_dir: Path, trigger: str) -> Dict:
    """현재 스냅샷을 jsonl에 1행 append하고 그 스냅샷을 반환한다."""
    snapshot = {
        "date": datetime.now(KST).isoformat(timespec="seconds"),
        "trigger": trigger,
        **_current_snapshot(asset_dir),
    }
    path = Path(asset_dir).expanduser() / HISTORY_FILENAME
    with path.open("a", encoding="utf-8") as f:
        f.write(json.dumps(snapshot, ensure_ascii=False) + "\n")
    logger.info("변동 이력 기록: %s (%s)", path, trigger)
    return snapshot


def read_history(asset_dir: Path, limit: int = 365) -> List[Dict]:
    """기록된 스냅샷을 오래된 순으로 최대 limit건 반환한다."""
    path = Path(asset_dir).expanduser() / HISTORY_FILENAME
    if not path.exists():
        return []
    rows: List[Dict] = []
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line:
            continue
        try:
            rows.append(json.loads(line))
        except json.JSONDecodeError:
            logger.warning("이력 파싱 실패 (건너뜀): %s", line[:80])
    return rows[-limit:]
