from datetime import date, datetime

from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from database import Base

# Saldo awal pengguna baru, sama dengan aplikasi Android GearHub.
OPENING_BALANCE = 250000


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    full_name: Mapped[str] = mapped_column(String(100))
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    nim: Mapped[str | None] = mapped_column(String(20))
    campus: Mapped[str | None] = mapped_column(String(100))
    phone: Mapped[str | None] = mapped_column(String(20))
    ktm_valid_until: Mapped[date | None] = mapped_column(Date)
    ktm_image_url: Mapped[str | None] = mapped_column(String(500))
    selfie_url: Mapped[str | None] = mapped_column(String(500))
    # "unverified" atau "verified"
    verification_status: Mapped[str] = mapped_column(String(20), default="unverified")
    # Salinan saldo untuk dibaca cepat. Sumber kebenarannya adalah ledger_entries,
    # dan keduanya hanya berubah lewat ledger.add_entry().
    balance: Mapped[int] = mapped_column(Integer, default=OPENING_BALANCE)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Gear(Base):
    __tablename__ = "gears"

    id: Mapped[int] = mapped_column(primary_key=True)
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    name: Mapped[str] = mapped_column(String(150))
    category: Mapped[str] = mapped_column(String(30))
    summary: Mapped[str | None] = mapped_column(Text)
    # "sangat_baik" atau "baik"
    condition: Mapped[str] = mapped_column(String(20))
    price_per_day: Mapped[int] = mapped_column(Integer)
    pickup_location: Mapped[str] = mapped_column(String(200))
    available_from: Mapped[date | None] = mapped_column(Date)
    available_until: Mapped[date | None] = mapped_column(Date)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    # Titik ambil gear. Kosong = pakai titik tengah area layanan (pickup_location).
    latitude: Mapped[float | None] = mapped_column(Float)
    longitude: Mapped[float | None] = mapped_column(Float)
    rating_avg: Mapped[float] = mapped_column(Float, default=0)
    rating_count: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    images: Mapped[list["GearImage"]] = relationship(cascade="all, delete-orphan")
    specs: Mapped[list["GearSpec"]] = relationship(cascade="all, delete-orphan")
    items: Mapped[list["GearItem"]] = relationship(cascade="all, delete-orphan")


class GearImage(Base):
    __tablename__ = "gear_images"

    id: Mapped[int] = mapped_column(primary_key=True)
    gear_id: Mapped[int] = mapped_column(ForeignKey("gears.id"), index=True)
    url: Mapped[str] = mapped_column(String(500))
    position: Mapped[int] = mapped_column(Integer, default=0)


class GearSpec(Base):
    __tablename__ = "gear_specs"

    id: Mapped[int] = mapped_column(primary_key=True)
    gear_id: Mapped[int] = mapped_column(ForeignKey("gears.id"), index=True)
    name: Mapped[str] = mapped_column(String(100))
    value: Mapped[str] = mapped_column(String(200))


class GearItem(Base):
    __tablename__ = "gear_items"

    id: Mapped[int] = mapped_column(primary_key=True)
    gear_id: Mapped[int] = mapped_column(ForeignKey("gears.id"), index=True)
    name: Mapped[str] = mapped_column(String(150))


class Rental(Base):
    __tablename__ = "rentals"

    id: Mapped[int] = mapped_column(primary_key=True)
    gear_id: Mapped[int] = mapped_column(ForeignKey("gears.id"), index=True)
    renter_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    start_date: Mapped[date] = mapped_column(Date)
    end_date: Mapped[date] = mapped_column(Date)
    rental_price: Mapped[int] = mapped_column(Integer)
    service_fee: Mapped[int] = mapped_column(Integer, default=0)
    deposit_amount: Mapped[int] = mapped_column(Integer, default=0)
    total_amount: Mapped[int] = mapped_column(Integer)
    # "wallet", "qris", atau "virtual_account"
    payment_method: Mapped[str | None] = mapped_column(String(20))
    # "pending", "active", "completed", "cancelled"
    status: Mapped[str] = mapped_column(String(20), default="pending")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    # Jumlah hari saat dipesan. Tidak berubah walau pengambilan dimajukan.
    booked_days: Mapped[int | None] = mapped_column(Integer)

    # Kode serah-terima 6 digit. Hanya pemilik gear yang boleh melihatnya.
    pickup_code: Mapped[str | None] = mapped_column(String(6))
    pickup_verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    pickup_failed_attempts: Mapped[int] = mapped_column(Integer, default=0)
    pickup_last_failed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    # Penyelesaian deposit (escrow dua tahap), sama dengan aplikasi Android.
    # deposit_status: REFUNDED, PARTIAL, DISPUTED, FORFEITED
    deposit_status: Mapped[str | None] = mapped_column(String(12))
    deposit_refund_amount: Mapped[int | None] = mapped_column(Integer)
    return_notes: Mapped[str | None] = mapped_column(Text)
    # owner_review: PENDING, APPROVED, DISPUTED, RESOLVED (kosong = sewa lama sebelum fitur ini)
    owner_review: Mapped[str | None] = mapped_column(String(10))
    return_submitted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    owner_reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    dispute_resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    dispute_resolution_note: Mapped[str | None] = mapped_column(Text)


class LedgerEntry(Base):
    """Buku besar saldo. Hanya ditambah, tidak pernah diubah atau dihapus."""

    __tablename__ = "ledger_entries"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    # Tanpa foreign key supaya riwayat saldo tetap ada walau sewa dihapus.
    rental_id: Mapped[int | None] = mapped_column(Integer)
    # Kunci unik per kejadian, supaya kejadian yang sama tidak tercatat dua kali.
    entry_key: Mapped[str] = mapped_column(String(100), unique=True)
    # OPENING_BALANCE, RENTAL_PAYMENT, DEPOSIT_REFUND, OWNER_PAYOUT,
    # DAMAGE_COMPENSATION, ADJUSTMENT (DEPOSIT_HOLD hanya ada di data lama)
    entry_type: Mapped[str] = mapped_column(String(30))
    # Positif = saldo masuk, negatif = saldo keluar.
    amount: Mapped[int] = mapped_column(Integer)
    balance_after: Mapped[int] = mapped_column(Integer)
    note: Mapped[str | None] = mapped_column(String(200))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class ConditionCheck(Base):
    __tablename__ = "condition_checks"
    __table_args__ = (UniqueConstraint("rental_id", "check_type", name="uq_check_rental_type"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    rental_id: Mapped[int] = mapped_column(ForeignKey("rentals.id", ondelete="CASCADE"), index=True)
    check_type: Mapped[str] = mapped_column(String(10))  # "before" | "after"
    condition: Mapped[str] = mapped_column(String(20))  # "baik" | "ada_kerusakan"
    notes: Mapped[str] = mapped_column(Text, default="")
    missing_items: Mapped[str] = mapped_column(Text, default="")  # satu nama per baris
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    photos: Mapped[list["ConditionCheckPhoto"]] = relationship(
        cascade="all, delete-orphan", order_by="ConditionCheckPhoto.position"
    )


class ConditionCheckPhoto(Base):
    __tablename__ = "condition_check_photos"

    id: Mapped[int] = mapped_column(primary_key=True)
    check_id: Mapped[int] = mapped_column(
        ForeignKey("condition_checks.id", ondelete="CASCADE"), index=True
    )
    url: Mapped[str] = mapped_column(String(500))
    position: Mapped[int] = mapped_column(Integer, default=0)


class Review(Base):
    __tablename__ = "reviews"
    __table_args__ = (UniqueConstraint("rental_id", "reviewer_id", name="uq_review_rental_reviewer"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    rental_id: Mapped[int | None] = mapped_column(
        ForeignKey("rentals.id", ondelete="CASCADE"), nullable=True
    )
    # "gear" = penyewa menilai gear, "renter" = pemilik menilai penyewa
    target: Mapped[str] = mapped_column(String(10), default="gear", server_default="gear")
    gear_id: Mapped[int] = mapped_column(ForeignKey("gears.id"), index=True)
    reviewer_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    rating: Mapped[int] = mapped_column(Integer)
    comment: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
