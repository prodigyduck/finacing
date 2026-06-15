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
