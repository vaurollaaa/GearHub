from datetime import datetime

from fastapi import APIRouter, Depends
from pydantic import BaseModel, ConfigDict
from sqlalchemy import and_, func, or_, select
from sqlalchemy.orm import Session

from database import get_db
from ledger import ensure_opening_entry
from lifecycle import run_deadlines
from models import LedgerEntry, Rental, User
from permissions import require_verified

router = APIRouter(prefix="/wallet", tags=["wallet"])

HISTORY_LIMIT = 100


class LedgerItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    rental_id: int | None
    entry_type: str
    amount: int
    balance_after: int
    note: str | None
    created_at: datetime


class WalletOut(BaseModel):
    balance: int
    held_deposit: int
    entries: list[LedgerItem]


@router.get("", response_model=WalletOut)
def get_wallet(
    db: Session = Depends(get_db),
    user: User = Depends(require_verified),
):
    run_deadlines(db)
    # Kunci baris pengguna supaya saldo awal tidak tercatat dua kali bila dua request bersamaan.
    db.refresh(user, with_for_update=True)
    ensure_opening_entry(db, user)
    db.commit()

    # Deposit masih ditahan: sewa menunggu/berjalan, pengembalian yang belum dikonfirmasi
    # pemilik, dan sengketa yang belum selesai.
    held = db.scalar(
        select(func.coalesce(func.sum(Rental.deposit_amount), 0)).where(
            Rental.renter_id == user.id,
            or_(
                Rental.status.in_(("pending", "active")),
                and_(
                    Rental.status == "completed",
                    Rental.owner_review.in_(("PENDING", "DISPUTED")),
                ),
            ),
        )
    )
    entries = db.scalars(
        select(LedgerEntry)
        .where(LedgerEntry.user_id == user.id)
        .order_by(LedgerEntry.id.desc())
        .limit(HISTORY_LIMIT)
    ).all()
    return WalletOut(balance=user.balance, held_deposit=int(held), entries=list(entries))
