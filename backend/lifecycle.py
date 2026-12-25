"""Siklus hidup sewa: pembatalan, penyelesaian deposit, dan batas waktu otomatis.

Alurnya sama dengan aplikasi Android (Supabase):
- Deposit ditahan sejak pembayaran sampai pemilik menyetujui pengembalian.
- Saat pemilik menyetujui (atau 48 jam berlalu tanpa respons, atau sengketa selesai):
  deposit kembali ke penyewa, uang sewa masuk ke pemilik, potongan deposit masuk ke pemilik.
- Sewa yang tidak pernah diambil sampai tanggal kembali dibatalkan otomatis dan
  deposit dikembalikan penuh.
"""

from datetime import date, datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

import deposit_policy as policy
from ledger import DAMAGE_COMPENSATION, DEPOSIT_REFUND, OWNER_PAYOUT, add_entry
from models import Gear, Rental, User

AUTO_APPROVE_HOURS = 48


def lock_users(db: Session, *user_ids: int) -> dict[int, User]:
    """Kunci baris pengguna dengan urutan id tetap supaya dua transaksi tidak saling menunggu."""
    ids = sorted(set(user_ids))
    users = db.scalars(select(User).where(User.id.in_(ids)).order_by(User.id).with_for_update()).all()
    return {u.id: u for u in users}


def refund_cancelled_deposit(db: Session, rental: Rental, gear: Gear) -> None:
    """Deposit kembali penuh bila sewa batal sebelum gear diambil."""
    users = lock_users(db, rental.renter_id)
    add_entry(
        db,
        users[rental.renter_id],
        DEPOSIT_REFUND,
        rental.deposit_amount,
        key=f"rental:{rental.id}:cancel_refund",
        note=f"Pengembalian deposit pembatalan {gear.name}",
        rental_id=rental.id,
    )


def settle_approved_return(db: Session, rental: Rental, gear: Gear) -> None:
    """Posting ledger setelah pemilik menyetujui atau sengketa diselesaikan."""
    users = lock_users(db, rental.renter_id, gear.owner_id)
    renter, owner = users[rental.renter_id], users[gear.owner_id]
    deposit = rental.deposit_amount
    refund = max(0, min(deposit, rental.deposit_refund_amount or 0))

    add_entry(
        db, renter, DEPOSIT_REFUND, refund,
        key=f"rental:{rental.id}:deposit_refund",
        note=f"Pengembalian deposit {gear.name}",
        rental_id=rental.id,
    )
    days = rental.booked_days or max(1, (rental.end_date - rental.start_date).days)
    add_entry(
        db, owner, OWNER_PAYOUT, rental.rental_price,
        key=f"rental:{rental.id}:owner_payout",
        note=f"Pendapatan sewa {gear.name} ({days} hari)",
        rental_id=rental.id,
    )
    add_entry(
        db, owner, DAMAGE_COMPENSATION, deposit - refund,
        key=f"rental:{rental.id}:damage_compensation",
        note=f"Kompensasi potongan deposit {gear.name}",
        rental_id=rental.id,
    )


def run_deadlines(db: Session) -> None:
    """Jalankan batas waktu yang sudah lewat. Aman dipanggil berulang dan dari banyak request."""
    today = date.today()
    now = datetime.now(timezone.utc)
    changed = False

    # 1. Sewa yang tidak pernah diambil sampai tanggal kembali: batal, deposit kembali penuh.
    expired = db.scalars(
        select(Rental)
        .where(Rental.status == "pending", Rental.end_date < today)
        .with_for_update(skip_locked=True)
    ).all()
    for rental in expired:
        gear = db.get(Gear, rental.gear_id)
        rental.status = "cancelled"
        rental.deposit_status = policy.REFUNDED
        rental.deposit_refund_amount = rental.deposit_amount
        rental.return_notes = (
            "Gear tidak diambil sampai tanggal kembali. "
            "Sewa dibatalkan otomatis dan deposit dikembalikan."
        )
        refund_cancelled_deposit(db, rental, gear)
        changed = True

    # 2. Pengembalian yang tidak direspons pemilik dalam 48 jam: disetujui otomatis.
    limit = now - timedelta(hours=AUTO_APPROVE_HOURS)
    stale = db.scalars(
        select(Rental)
        .where(
            Rental.status == "completed",
            Rental.owner_review == "PENDING",
            Rental.return_submitted_at < limit,
        )
        .with_for_update(skip_locked=True)
    ).all()
    for rental in stale:
        gear = db.get(Gear, rental.gear_id)
        rental.owner_review = "APPROVED"
        rental.owner_reviewed_at = now
        rental.return_notes = (
            (rental.return_notes or "")
            + "\n\nDisetujui otomatis karena pemilik tidak merespons dalam 48 jam."
        ).strip()
        settle_approved_return(db, rental, gear)
        changed = True

    if changed:
        db.commit()
