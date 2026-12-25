import secrets
from datetime import date, datetime, timedelta, timezone
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field, field_validator
from sqlalchemy import select
from sqlalchemy.orm import Session

import deposit_policy as policy
from database import get_db
from ledger import RENTAL_PAYMENT, add_entry, ensure_opening_entry
from lifecycle import (
    lock_users,
    refund_cancelled_deposit,
    run_deadlines,
    settle_approved_return,
)
from models import (
    ConditionCheck,
    ConditionCheckPhoto,
    Gear,
    GearImage,
    GearItem,
    Rental,
    Review,
    User,
)
from permissions import require_verified
from verification import CLOUDINARY_PREFIX

router = APIRouter(prefix="/rentals", tags=["rentals"])

SERVICE_FEE = 5000
DEPOSIT_AMOUNT = policy.DEPOSIT
MAX_RENTAL_DAYS = 14
BLOCKING_STATUSES = ("pending", "active")
PIN_MAX_FAILED = 5
PIN_LOCK_MINUTES = 15


class QuoteOut(BaseModel):
    gear_id: int
    start_date: date
    end_date: date
    days: int
    price_per_day: int
    rental_price: int
    service_fee: int
    deposit_amount: int
    total_amount: int


class RentalCreate(BaseModel):
    gear_id: int
    start_date: date
    end_date: date
    payment_method: Literal["wallet", "qris", "virtual_account"]


class RentalOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    gear_id: int
    start_date: date
    end_date: date
    rental_price: int
    service_fee: int
    deposit_amount: int
    total_amount: int
    payment_method: str | None
    status: str


class RentalCreated(BaseModel):
    rental: RentalOut
    balance: int


class RentalItem(BaseModel):
    """Sewa dilihat dari sisi penyewa (tab Semua, Aktif, Menunggu, Selesai)."""

    id: int
    status: str
    gear_id: int
    gear_name: str
    gear_image: str | None
    owner_name: str
    start_date: date
    end_date: date
    rental_price: int
    service_fee: int
    deposit_amount: int
    total_amount: int
    payment_method: str | None
    has_before: bool
    has_after: bool
    after_condition: str | None
    review_rating: int | None
    owner_review: str | None
    deposit_status: str | None
    deposit_refund_amount: int | None
    return_notes: str | None


class RentalDetail(RentalItem):
    gear_items: list[str]
    core_item: str | None


class IncomingItem(BaseModel):
    """Sewa dilihat dari sisi pemilik gear (tab Disewakan)."""

    id: int
    status: str
    gear_id: int
    gear_name: str
    gear_image: str | None
    renter_name: str
    start_date: date
    end_date: date
    income: int
    owner_review: str | None
    deposit_status: str | None
    deposit_refund_amount: int | None
    return_notes: str | None
    # Hanya terisi selama sewa menunggu diambil.
    pickup_code: str | None
    pickup_photos: list[str]
    return_photos: list[str]
    review_rating: int | None


class OwnerEarnings(BaseModel):
    received: int
    upcoming: int
    completed_count: int


class IncomingOut(BaseModel):
    earnings: OwnerEarnings
    items: list[IncomingItem]


def clean_photos(urls: list[str]) -> list[str]:
    for url in urls:
        if not url.startswith(CLOUDINARY_PREFIX) or len(url) > 500:
            raise ValueError("URL foto tidak valid")
    return urls


def clean_items(items: list[str]) -> list[str]:
    return [i.strip()[:150] for i in items if i.strip()]


class PickupCreate(BaseModel):
    pickup_code: str = Field(min_length=6, max_length=6, pattern=r"^[0-9]{6}$")
    photo_urls: list[str] = Field(min_length=1, max_length=5)
    condition: Literal["baik", "rusak_ringan", "rusak_berat"] = "baik"
    notes: str = Field(default="", max_length=800)
    missing_items: list[str] = Field(default_factory=list, max_length=20)

    @field_validator("photo_urls")
    @classmethod
    def check_photos(cls, urls: list[str]) -> list[str]:
        return clean_photos(urls)

    @field_validator("missing_items")
    @classmethod
    def check_items(cls, items: list[str]) -> list[str]:
        return clean_items(items)


class PickupResult(BaseModel):
    status: str
    start_date: date
    message: str


class ReturnCreate(BaseModel):
    condition: Literal["baik", "rusak_ringan", "rusak_berat"]
    notes: str = Field(default="", max_length=800)
    missing_items: list[str] = Field(default_factory=list, max_length=20)
    photo_urls: list[str] = Field(min_length=1, max_length=5)

    @field_validator("photo_urls")
    @classmethod
    def check_photos(cls, urls: list[str]) -> list[str]:
        return clean_photos(urls)

    @field_validator("missing_items")
    @classmethod
    def check_items(cls, items: list[str]) -> list[str]:
        return clean_items(items)


class ReturnResult(BaseModel):
    status: str
    owner_review: str
    deposit_status: str
    deposit: int
    deduction: int
    refund: int
    missing_items: list[str]
    deduction_lines: list[str]
    owner_will_contact: bool
    message: str
    balance: int


class CancelResult(BaseModel):
    status: str
    refunded: int
    balance: int


class OwnerReviewCreate(BaseModel):
    approve: bool
    note: str = Field(default="", max_length=500)


class ResolveCreate(BaseModel):
    refund_amount: int = Field(ge=0, le=DEPOSIT_AMOUNT)
    note: str = Field(default="", max_length=500)


class OwnerActionResult(BaseModel):
    owner_review: str
    message: str
    balance: int


class ReviewCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    rating: int = Field(ge=1, le=5)
    comment: str = Field(default="", max_length=500)


class ReviewResult(BaseModel):
    rating_avg: float
    rating_count: int


def get_active_gear(db: Session, gear_id: int, lock: bool = False) -> Gear:
    stmt = select(Gear).where(Gear.id == gear_id, Gear.is_active.is_(True))
    if lock:
        stmt = stmt.with_for_update()
    gear = db.scalars(stmt).first()
    if gear is None:
        raise HTTPException(status_code=404, detail="Gear tidak ditemukan")
    return gear


def validate_dates(gear: Gear, start: date, end: date) -> None:
    if start < date.today():
        raise HTTPException(status_code=400, detail="Tanggal pickup tidak boleh di masa lalu")
    if end <= start:
        raise HTTPException(status_code=400, detail="Tanggal return harus setelah tanggal pickup")
    if (end - start).days > MAX_RENTAL_DAYS:
        raise HTTPException(
            status_code=400, detail=f"Durasi sewa maksimal {MAX_RENTAL_DAYS} hari"
        )
    if (gear.available_from and start < gear.available_from) or (
        gear.available_until and end > gear.available_until
    ):
        raise HTTPException(
            status_code=400, detail="Tanggal di luar periode ketersediaan gear"
        )


def has_conflict(
    db: Session, gear_id: int, start: date, end: date, exclude_id: int | None = None
) -> bool:
    conditions = [
        Rental.gear_id == gear_id,
        Rental.status.in_(BLOCKING_STATUSES),
        Rental.start_date < end,
        Rental.end_date > start,
    ]
    if exclude_id is not None:
        conditions.append(Rental.id != exclude_id)
    return db.scalars(select(Rental.id).where(*conditions).limit(1)).first() is not None


def build_quote(db: Session, gear: Gear, start: date, end: date, user: User) -> QuoteOut:
    if gear.owner_id == user.id:
        raise HTTPException(status_code=400, detail="Kamu tidak bisa menyewa gear milikmu sendiri")
    validate_dates(gear, start, end)
    if has_conflict(db, gear.id, start, end):
        raise HTTPException(
            status_code=409, detail="Tanggal yang dipilih sudah dipesan penyewa lain"
        )

    days = (end - start).days
    rental_price = gear.price_per_day * days
    return QuoteOut(
        gear_id=gear.id,
        start_date=start,
        end_date=end,
        days=days,
        price_per_day=gear.price_per_day,
        rental_price=rental_price,
        service_fee=SERVICE_FEE,
        deposit_amount=DEPOSIT_AMOUNT,
        total_amount=rental_price + SERVICE_FEE + DEPOSIT_AMOUNT,
    )


def split_missing(value: str) -> list[str]:
    return [line for line in value.split("\n") if line]


def included_items(db: Session, gear_id: int) -> list[str]:
    """Daftar kelengkapan gear; item pertama adalah item utama."""
    return list(
        db.scalars(select(GearItem.name).where(GearItem.gear_id == gear_id).order_by(GearItem.id)).all()
    )


def first_images(db: Session, gear_ids: set[int]) -> dict[int, str]:
    first: dict[int, str] = {}
    images = db.scalars(
        select(GearImage).where(GearImage.gear_id.in_(gear_ids)).order_by(GearImage.position)
    ).all()
    for img in images:
        first.setdefault(img.gear_id, img.url)
    return first


def load_checks(db: Session, rental_ids: list[int]) -> dict[tuple[int, str], ConditionCheck]:
    checks: dict[tuple[int, str], ConditionCheck] = {}
    for check in db.scalars(
        select(ConditionCheck).where(ConditionCheck.rental_id.in_(rental_ids))
    ).all():
        checks[(check.rental_id, check.check_type)] = check
    return checks


def rental_rows(db: Session, *conditions):
    stmt = (
        select(Rental, Gear, User)
        .join(Gear, Gear.id == Rental.gear_id)
        .join(User, User.id == Gear.owner_id)
        .where(*conditions)
        .order_by(Rental.id.desc())
    )
    return db.execute(stmt).all()


def build_items(db: Session, rows) -> list[RentalItem]:
    if not rows:
        return []

    images = first_images(db, {gear.id for _, gear, _ in rows})
    rental_ids = [rental.id for rental, _, _ in rows]
    checks = load_checks(db, rental_ids)
    ratings: dict[int, int] = {
        review.rental_id: review.rating
        for review in db.scalars(
            select(Review).where(Review.rental_id.in_(rental_ids), Review.target == "gear")
        ).all()
    }

    items = []
    for rental, gear, owner in rows:
        after = checks.get((rental.id, "after"))
        items.append(
            RentalItem(
                id=rental.id,
                status=rental.status,
                gear_id=gear.id,
                gear_name=gear.name,
                gear_image=images.get(gear.id),
                owner_name=owner.full_name,
                start_date=rental.start_date,
                end_date=rental.end_date,
                rental_price=rental.rental_price,
                service_fee=rental.service_fee,
                deposit_amount=rental.deposit_amount,
                total_amount=rental.total_amount,
                payment_method=rental.payment_method,
                has_before=(rental.id, "before") in checks,
                has_after=after is not None,
                after_condition=after.condition if after else None,
                review_rating=ratings.get(rental.id),
                owner_review=rental.owner_review,
                deposit_status=rental.deposit_status,
                deposit_refund_amount=rental.deposit_refund_amount,
                return_notes=rental.return_notes,
            )
        )
    return items


def is_settled_for_owner(rental: Rental) -> bool:
    """Pendapatan sudah cair: sewa selesai dan pemilik tidak sedang menunggu/bersengketa."""
    return rental.status == "completed" and rental.owner_review not in ("PENDING", "DISPUTED")


def build_incoming(db: Session, rows) -> IncomingOut:
    if not rows:
        return IncomingOut(earnings=OwnerEarnings(received=0, upcoming=0, completed_count=0), items=[])

    images = first_images(db, {gear.id for _, gear, _ in rows})
    rental_ids = [rental.id for rental, _, _ in rows]
    checks = load_checks(db, rental_ids)
    ratings = {
        review.rental_id: review.rating
        for review in db.scalars(
            select(Review).where(Review.rental_id.in_(rental_ids), Review.target == "renter")
        ).all()
    }

    items: list[IncomingItem] = []
    received = upcoming = completed = 0
    for rental, gear, renter in rows:
        if rental.status == "cancelled":
            pass
        elif is_settled_for_owner(rental):
            received += rental.rental_price
            completed += 1
        else:
            upcoming += rental.rental_price

        before = checks.get((rental.id, "before"))
        after = checks.get((rental.id, "after"))
        items.append(
            IncomingItem(
                id=rental.id,
                status=rental.status,
                gear_id=gear.id,
                gear_name=gear.name,
                gear_image=images.get(gear.id),
                renter_name=renter.full_name,
                start_date=rental.start_date,
                end_date=rental.end_date,
                income=rental.rental_price,
                owner_review=rental.owner_review,
                deposit_status=rental.deposit_status,
                deposit_refund_amount=rental.deposit_refund_amount,
                return_notes=rental.return_notes,
                pickup_code=rental.pickup_code if rental.status == "pending" else None,
                pickup_photos=[p.url for p in before.photos] if before else [],
                return_photos=[p.url for p in after.photos] if after else [],
                review_rating=ratings.get(rental.id),
            )
        )
    return IncomingOut(
        earnings=OwnerEarnings(received=received, upcoming=upcoming, completed_count=completed),
        items=items,
    )


def aware(value: datetime | None) -> datetime | None:
    """Samakan zona waktu supaya perbandingan aman di semua database."""
    if value is not None and value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value


def new_pickup_code() -> str:
    return f"{secrets.randbelow(1_000_000):06d}"


def get_owned_rental(db: Session, rental_id: int, user: User) -> tuple[Rental, Gear]:
    """Sewa dari gear milik pengguna (sisi pemilik), dikunci untuk diubah."""
    rental = db.scalars(select(Rental).where(Rental.id == rental_id).with_for_update()).first()
    gear = db.get(Gear, rental.gear_id) if rental else None
    if rental is None or gear is None or gear.owner_id != user.id:
        raise HTTPException(status_code=404, detail="Sewa tidak ditemukan")
    return rental, gear


def get_own_rental(db: Session, rental_id: int, user: User) -> Rental:
    """Sewa milik penyewa, dikunci untuk diubah."""
    rental = db.scalars(select(Rental).where(Rental.id == rental_id).with_for_update()).first()
    if rental is None or rental.renter_id != user.id:
        raise HTTPException(status_code=404, detail="Sewa tidak ditemukan")
    return rental


def effective_pickup_date(db: Session, rental: Rental, gear: Gear, today: date) -> date:
    """Mengambil sebelum tanggal pesanan memajukan awal sewa ke hari ini,
    kecuali hari-hari tambahan itu sudah dipakai pemesan lain (PickupDatePolicy di Android)."""
    booked = rental.start_date
    if booked <= today:
        return booked
    if gear.available_from and today < gear.available_from:
        return booked
    if has_conflict(db, rental.gear_id, today, booked, exclude_id=rental.id):
        return booked
    return today


@router.get("/quote", response_model=QuoteOut)
def get_quote(
    gear_id: int,
    start_date: date,
    end_date: date,
    db: Session = Depends(get_db),
    user: User = Depends(require_verified),
):
    gear = get_active_gear(db, gear_id)
    return build_quote(db, gear, start_date, end_date, user)


@router.get("/mine", response_model=list[RentalItem])
def my_rentals(
    db: Session = Depends(get_db),
    user: User = Depends(require_verified),
):
    run_deadlines(db)
    return build_items(db, rental_rows(db, Rental.renter_id == user.id))


@router.get("/incoming", response_model=IncomingOut)
def incoming_rentals(
    db: Session = Depends(get_db),
    user: User = Depends(require_verified),
):
    run_deadlines(db)
    stmt = (
        select(Rental, Gear, User)
        .join(Gear, Gear.id == Rental.gear_id)
        .join(User, User.id == Rental.renter_id)
        .where(Gear.owner_id == user.id)
        .order_by(Rental.id.desc())
    )
    return build_incoming(db, db.execute(stmt).all())


@router.get("/{rental_id}", response_model=RentalDetail)
def get_rental(
    rental_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_verified),
):
    rows = rental_rows(db, Rental.id == rental_id, Rental.renter_id == user.id)
    if not rows:
        raise HTTPException(status_code=404, detail="Sewa tidak ditemukan")
    item = build_items(db, rows)[0]
    items = included_items(db, item.gear_id)
    return RentalDetail(**item.model_dump(), gear_items=items, core_item=items[0] if items else None)


@router.post("", response_model=RentalCreated, status_code=201)
def create_rental(
    payload: RentalCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_verified),
):
    # Kunci baris gear supaya dua penyewa tidak bisa memesan tanggal yang sama bersamaan.
    gear = get_active_gear(db, payload.gear_id, lock=True)
    quote = build_quote(db, gear, payload.start_date, payload.end_date, user)

    # Kunci baris penyewa, lalu periksa saldo SEBELUM menulis apa pun.
    db.refresh(user, with_for_update=True)
    ensure_opening_entry(db, user)

    # Saldo membayar seluruh total. QRIS dan Virtual Account (simulasi) membayar sewa dan
    # biaya layanan di luar; deposit SELALU diambil dari Saldo GearHub.
    debit = quote.total_amount if payload.payment_method == "wallet" else quote.deposit_amount
    if user.balance < debit:
        raise HTTPException(
            status_code=400,
            detail=f"Saldo GearHub tidak cukup untuk menyewa gear ini (butuh {policy.rupiah(debit)})",
        )

    rental = Rental(
        gear_id=gear.id,
        renter_id=user.id,
        start_date=quote.start_date,
        end_date=quote.end_date,
        booked_days=quote.days,
        rental_price=quote.rental_price,
        service_fee=quote.service_fee,
        deposit_amount=quote.deposit_amount,
        total_amount=quote.total_amount,
        payment_method=payload.payment_method,
        status="pending",
        pickup_code=new_pickup_code(),
    )
    db.add(rental)
    db.flush()  # supaya rental.id tersedia untuk kunci ledger

    if payload.payment_method == "wallet":
        note = f"Pembayaran sewa {gear.name} ({quote.days} hari + biaya layanan + deposit)"
    else:
        note = f"Deposit sewa {gear.name} (ditahan dari Saldo)"
    add_entry(
        db,
        user,
        RENTAL_PAYMENT,
        -debit,
        key=f"rental:{rental.id}:payment",
        note=note[:200],
        rental_id=rental.id,
    )

    db.commit()
    db.refresh(rental)
    db.refresh(user)
    return RentalCreated(rental=RentalOut.model_validate(rental), balance=user.balance)


@router.post("/{rental_id}/cancel", response_model=CancelResult)
def cancel_rental(
    rental_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_verified),
):
    rental = get_own_rental(db, rental_id, user)
    if rental.status != "pending":
        raise HTTPException(status_code=400, detail="Hanya sewa yang menunggu yang bisa dibatalkan")

    gear = db.get(Gear, rental.gear_id)
    rental.status = "cancelled"
    refund_cancelled_deposit(db, rental, gear)
    db.commit()
    db.refresh(user)
    return CancelResult(status=rental.status, refunded=rental.deposit_amount, balance=user.balance)


@router.post("/{rental_id}/pickup", response_model=PickupResult, status_code=201)
def confirm_pickup(
    rental_id: int,
    payload: PickupCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_verified),
):
    """Penyewa memasukkan kode 6 digit dari pemilik + foto kondisi awal untuk memulai sewa."""
    rental = get_own_rental(db, rental_id, user)
    if rental.status != "pending":
        raise HTTPException(status_code=400, detail="Sewa ini tidak dalam status menunggu pengambilan")

    now = datetime.now(timezone.utc)
    last_failed = aware(rental.pickup_last_failed_at)
    window_start = now - timedelta(minutes=PIN_LOCK_MINUTES)
    locked = (
        rental.pickup_failed_attempts >= PIN_MAX_FAILED
        and last_failed is not None
        and last_failed > window_start
    )
    if locked:
        raise HTTPException(
            status_code=429,
            detail="Kode serah-terima salah terlalu sering. Coba lagi dalam 15 menit.",
        )
    if not rental.pickup_code or not secrets.compare_digest(payload.pickup_code, rental.pickup_code):
        window_over = last_failed is None or last_failed <= window_start
        rental.pickup_failed_attempts = 1 if window_over else rental.pickup_failed_attempts + 1
        rental.pickup_last_failed_at = now
        db.commit()  # percobaan salah harus tetap tercatat
        raise HTTPException(
            status_code=400, detail="Kode serah-terima salah. Minta kode 6 digit dari pemilik gear."
        )

    gear = db.get(Gear, rental.gear_id)
    rental.start_date = effective_pickup_date(db, rental, gear, date.today())
    rental.status = "active"
    rental.pickup_verified_at = now
    rental.pickup_failed_attempts = 0
    rental.pickup_last_failed_at = None
    db.add(
        ConditionCheck(
            rental_id=rental.id,
            check_type="before",
            condition=payload.condition,
            notes=payload.notes.strip(),
            missing_items="\n".join(payload.missing_items),
            photos=[ConditionCheckPhoto(url=u, position=i) for i, u in enumerate(payload.photo_urls)],
        )
    )
    db.commit()
    return PickupResult(
        status=rental.status,
        start_date=rental.start_date,
        message="Sewa kamu sekarang berstatus Sedang disewa. Jangan lupa kembalikan sesuai jadwal.",
    )


@router.post("/{rental_id}/return", response_model=ReturnResult, status_code=201)
def submit_return(
    rental_id: int,
    payload: ReturnCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_verified),
):
    """Penyewa melapor pengembalian. Deposit ditahan sampai pemilik menyetujui."""
    rental = get_own_rental(db, rental_id, user)
    if rental.status != "active":
        raise HTTPException(
            status_code=400, detail="Pengembalian hanya bisa setelah gear diambil dan sewa berjalan"
        )

    items = included_items(db, rental.gear_id)
    settlement = policy.settle(payload.condition, items, payload.missing_items, rental.deposit_amount)

    db.add(
        ConditionCheck(
            rental_id=rental.id,
            check_type="after",
            condition=payload.condition,
            notes=payload.notes.strip(),
            missing_items="\n".join(settlement.missing_items),
            photos=[ConditionCheckPhoto(url=u, position=i) for i, u in enumerate(payload.photo_urls)],
        )
    )
    rental.status = "completed"
    rental.deposit_status = settlement.status
    rental.deposit_refund_amount = settlement.refund
    rental.return_notes = policy.return_notes(payload.condition, settlement, payload.notes)
    rental.owner_review = "DISPUTED" if settlement.status == policy.DISPUTED else "PENDING"
    rental.return_submitted_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(user)

    return ReturnResult(
        status=rental.status,
        owner_review=rental.owner_review,
        deposit_status=settlement.status,
        deposit=settlement.deposit,
        deduction=settlement.deduction,
        refund=settlement.refund,
        missing_items=settlement.missing_items,
        deduction_lines=policy.deduction_lines(payload.condition, settlement),
        owner_will_contact=settlement.owner_will_contact,
        message=policy.result_message(payload.condition, settlement),
        balance=user.balance,
    )


@router.post("/{rental_id}/owner-review", response_model=OwnerActionResult)
def owner_review_return(
    rental_id: int,
    payload: OwnerReviewCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_verified),
):
    """Pemilik menyetujui atau menyanggah laporan pengembalian."""
    rental, gear = get_owned_rental(db, rental_id, user)
    if rental.status != "completed" or rental.owner_review != "PENDING":
        raise HTTPException(status_code=400, detail="Pengembalian ini tidak bisa dikonfirmasi")

    rental.owner_reviewed_at = datetime.now(timezone.utc)
    if payload.approve:
        rental.owner_review = "APPROVED"
        settle_approved_return(db, rental, gear)
        message = "Pengembalian dikonfirmasi. Deposit penyewa dan pendapatan kamu diselesaikan."
    else:
        reason = payload.note.strip() or "Kondisi gear tidak sesuai laporan penyewa."
        rental.owner_review = "DISPUTED"
        rental.deposit_status = policy.DISPUTED
        rental.deposit_refund_amount = 0
        rental.return_notes = ((rental.return_notes or "") + f"\n\nDisanggah pemilik: {reason}").strip()
        message = "Laporan pengembalian disanggah. Deposit ditandai sengketa."
    db.commit()
    db.refresh(user)
    return OwnerActionResult(owner_review=rental.owner_review, message=message, balance=user.balance)


@router.post("/{rental_id}/resolve", response_model=OwnerActionResult)
def resolve_dispute(
    rental_id: int,
    payload: ResolveCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_verified),
):
    """Pemilik menyelesaikan sengketa dengan menentukan nominal deposit yang dikembalikan."""
    rental, gear = get_owned_rental(db, rental_id, user)
    if rental.status != "completed" or rental.owner_review != "DISPUTED":
        raise HTTPException(status_code=400, detail="Sengketa ini tidak bisa diselesaikan")

    amount = payload.refund_amount
    note = payload.note.strip()
    now = datetime.now(timezone.utc)
    rental.owner_review = "RESOLVED"
    rental.deposit_status = (
        policy.REFUNDED if amount == rental.deposit_amount
        else policy.FORFEITED if amount == 0
        else policy.PARTIAL
    )
    rental.deposit_refund_amount = amount
    rental.dispute_resolved_at = now
    rental.dispute_resolution_note = note or None
    rental.return_notes = (
        (rental.return_notes or "")
        + f"\n\nSengketa diselesaikan (pengembalian deposit Rp{amount})"
        + (f": {note}" if note else ".")
    ).strip()
    settle_approved_return(db, rental, gear)
    db.commit()
    db.refresh(user)
    return OwnerActionResult(
        owner_review="RESOLVED",
        message=f"Sengketa selesai. Pengembalian deposit {policy.rupiah(amount)} dicatat.",
        balance=user.balance,
    )


@router.post("/{rental_id}/review", response_model=ReviewResult, status_code=201)
def submit_review(
    rental_id: int,
    payload: ReviewCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_verified),
):
    """Penyewa menilai gear; pemilik menilai penyewa. Rating 3 ke bawah wajib disertai alasan."""
    # Kunci baris sewa supaya klik ganda tidak membuat dua ulasan.
    rental = db.scalars(
        select(Rental).where(Rental.id == rental_id).with_for_update()
    ).first()
    gear = db.scalars(select(Gear).where(Gear.id == rental.gear_id).with_for_update()).first() if rental else None
    if rental is None or gear is None:
        raise HTTPException(status_code=404, detail="Sewa tidak ditemukan")
    if rental.renter_id == user.id:
        target = "gear"
    elif gear.owner_id == user.id:
        target = "renter"
    else:
        raise HTTPException(status_code=404, detail="Sewa tidak ditemukan")

    if rental.status != "completed":
        raise HTTPException(status_code=400, detail="Ulasan bisa diberikan setelah sewa selesai")
    if payload.rating <= 3 and not payload.comment:
        raise HTTPException(
            status_code=400, detail="Ceritakan alasannya untuk rating 3 bintang ke bawah"
        )
    already = db.scalars(
        select(Review.id).where(Review.rental_id == rental.id, Review.reviewer_id == user.id)
    ).first()
    if already is not None:
        raise HTTPException(status_code=409, detail="Kamu sudah memberi ulasan untuk sewa ini")

    db.add(
        Review(
            rental_id=rental.id,
            gear_id=gear.id,
            reviewer_id=user.id,
            target=target,
            rating=payload.rating,
            comment=payload.comment,
        )
    )

    if target == "gear":
        # Lanjutkan rata-rata yang sudah ada (termasuk rating awal dari data seed).
        total = gear.rating_avg * gear.rating_count + payload.rating
        gear.rating_count += 1
        gear.rating_avg = round(total / gear.rating_count, 2)

    db.commit()
    return ReviewResult(rating_avg=gear.rating_avg, rating_count=gear.rating_count)
