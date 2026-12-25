"""Pencatatan saldo lewat buku besar (ledger).

Semua perubahan saldo HARUS lewat add_entry(), jangan mengubah user.balance langsung.
Panggil add_entry() hanya setelah baris user dikunci (with_for_update).
"""

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from models import LedgerEntry, User

OPENING_BALANCE = "OPENING_BALANCE"
RENTAL_PAYMENT = "RENTAL_PAYMENT"
DEPOSIT_HOLD = "DEPOSIT_HOLD"
DEPOSIT_REFUND = "DEPOSIT_REFUND"
OWNER_PAYOUT = "OWNER_PAYOUT"
DAMAGE_COMPENSATION = "DAMAGE_COMPENSATION"
ADJUSTMENT = "ADJUSTMENT"


def ensure_opening_entry(db: Session, user: User) -> None:
    """Catat saldo awal bila pengguna belum punya riwayat saldo sama sekali."""
    has_entries = db.scalars(
        select(LedgerEntry.id).where(LedgerEntry.user_id == user.id).limit(1)
    ).first()
    if has_entries is None and user.balance != 0:
        db.add(
            LedgerEntry(
                user_id=user.id,
                entry_key=f"opening:{user.id}",
                entry_type=OPENING_BALANCE,
                amount=user.balance,
                balance_after=user.balance,
                note="Saldo awal GearHub",
            )
        )
        db.flush()


def add_entry(
    db: Session,
    user: User,
    entry_type: str,
    amount: int,
    key: str,
    note: str,
    rental_id: int | None = None,
) -> None:
    """Tambah satu baris ledger dan perbarui saldo pengguna dalam transaksi yang sama."""
    if amount == 0:
        return
    ensure_opening_entry(db, user)
    if db.scalars(select(LedgerEntry.id).where(LedgerEntry.entry_key == key)).first() is not None:
        return  # kejadian ini sudah pernah dicatat
    if user.balance + amount < 0:
        raise HTTPException(status_code=400, detail="Saldo GearHub tidak cukup")

    user.balance += amount
    db.add(
        LedgerEntry(
            user_id=user.id,
            rental_id=rental_id,
            entry_key=key,
            entry_type=entry_type,
            amount=amount,
            balance_after=user.balance,
            note=note,
        )
    )
    db.flush()
