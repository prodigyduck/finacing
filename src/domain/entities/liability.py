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
