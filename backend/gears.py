from collections import defaultdict
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from auth import get_current_user
from database import get_db
from models import Gear, GearImage, GearItem, GearSpec, Rental, Review, User
from permissions import require_verified
from verification import CLOUDINARY_PREFIX

router = APIRouter(prefix="/gears", tags=["gears"])

ALLOWED_CATEGORIES = {"Kamera", "Lensa", "Audio", "Lighting"}
ALLOWED_CONDITIONS = {"sangat_baik", "baik"}


class GearCard(BaseModel):
    id: int
    name: str
    category: str
    price_per_day: int
    pickup_location: str
    rating_avg: float
    rating_count: int
    image_url: str | None


class BookedRange(BaseModel):
    start_date: date
    end_date: date


class GearListItem(GearCard):
    """Kartu gear lengkap untuk pencarian: cukup data untuk filter, urutan, dan petunjuk cocok."""

    owner_name: str
    latitude: float | None
    longitude: float | None
    specs: list[str]
    items: list[str]
    highlights: list[str]
    available_from: date | None
    available_until: date | None
    booked: list[BookedRange]


class OwnerOut(BaseModel):
    id: int
    full_name: str
    verification_status: str


class SpecOut(BaseModel):
    name: str
    value: str


class GearDetail(GearCard):
    latitude: float | None
    longitude: float | None
    condition: str
    highlights: list[str]
    images: list[str]
    specs: list[SpecOut]
    items: list[str]
    available_from: date | None
    available_until: date | None
    owner: OwnerOut


class SpecIn(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    name: str = Field(min_length=1, max_length=100)
    value: str = Field(min_length=1, max_length=200)


class GearCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    name: str = Field(min_length=3, max_length=150)
    category: str
    summary: str = Field(min_length=10, max_length=2000)
    condition: str
    price_per_day: int = Field(ge=10_000, le=1_000_000)
    pickup_location: str = Field(min_length=3, max_length=200)
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)
    available_from: date
    available_until: date
    image_urls: list[str] = Field(min_length=1, max_length=8)
    specs: list[SpecIn] = Field(default_factory=list, max_length=20)
    items: list[str] = Field(default_factory=list, max_length=20)

    @field_validator("category")
    @classmethod
    def check_category(cls, v: str) -> str:
        if v not in ALLOWED_CATEGORIES:
            raise ValueError("Kategori tidak valid")
        return v

    @field_validator("condition")
    @classmethod
    def check_condition(cls, v: str) -> str:
        if v not in ALLOWED_CONDITIONS:
            raise ValueError("Kondisi tidak valid")
        return v

    @field_validator("image_urls")
    @classmethod
    def check_images(cls, urls: list[str]) -> list[str]:
        for url in urls:
            if not url.startswith(CLOUDINARY_PREFIX) or len(url) > 500:
                raise ValueError("URL foto tidak valid")
        return urls

    @field_validator("items")
    @classmethod
    def clean_items(cls, items: list[str]) -> list[str]:
        cleaned = [i.strip() for i in items if i.strip()]
        if any(len(i) > 150 for i in cleaned):
            raise ValueError("Nama kelengkapan terlalu panjang (maks. 150 karakter)")
        return cleaned

    @model_validator(mode="after")
    def check_dates(self):
        if self.available_from < date.today():
            raise ValueError("Tanggal mulai tidak boleh di masa lalu")
        if self.available_until < self.available_from:
            raise ValueError("Tanggal akhir tidak boleh sebelum tanggal mulai")
        return self


def sorted_image_urls(gear: Gear) -> list[str]:
    return [img.url for img in sorted(gear.images, key=lambda i: i.position)]


def to_card(gear: Gear) -> GearCard:
    urls = sorted_image_urls(gear)
    return GearCard(
        id=gear.id,
        name=gear.name,
        category=gear.category,
        price_per_day=gear.price_per_day,
        pickup_location=gear.pickup_location,
        rating_avg=gear.rating_avg,
        rating_count=gear.rating_count,
        image_url=urls[0] if urls else None,
    )


@router.get("", response_model=list[GearListItem])
def list_gears(
    category: str | None = None,
    q: str | None = Query(default=None, max_length=100),
    limit: int = Query(default=50, ge=1, le=100),
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    stmt = (
        select(Gear)
        .where(Gear.is_active.is_(True))
        .options(selectinload(Gear.images), selectinload(Gear.specs), selectinload(Gear.items))
    )
    if category:
        stmt = stmt.where(Gear.category.ilike(category))
    if q and q.strip():
        stmt = stmt.where(Gear.name.ilike(f"%{q.strip()}%"))
    stmt = stmt.order_by(Gear.id.desc()).limit(limit)
    gears = db.scalars(stmt).all()
    ids = [g.id for g in gears]

    owners = {}
    booked: dict[int, list[BookedRange]] = defaultdict(list)
    if ids:
        owners = {
            u.id: u.full_name
            for u in db.scalars(select(User).where(User.id.in_({g.owner_id for g in gears}))).all()
        }
        for r in db.scalars(
            select(Rental).where(
                Rental.gear_id.in_(ids),
                Rental.status.in_(("pending", "active")),
                Rental.end_date >= date.today(),
            )
        ).all():
            booked[r.gear_id].append(BookedRange(start_date=r.start_date, end_date=r.end_date))

    return [
        GearListItem(
            **to_card(g).model_dump(),
            owner_name=owners.get(g.owner_id, ""),
            latitude=g.latitude,
            longitude=g.longitude,
            specs=[f"{s.name} {s.value}" for s in g.specs],
            items=[i.name for i in sorted(g.items, key=lambda i: i.id)],
            highlights=[line for line in (g.summary or "").splitlines() if line.strip()],
            available_from=g.available_from,
            available_until=g.available_until,
            booked=booked.get(g.id, []),
        )
        for g in gears
    ]


# Penting: "/mine" harus didefinisikan SEBELUM "/{gear_id}".
@router.get("/mine", response_model=list[GearCard])
def my_gears(
    db: Session = Depends(get_db),
    user: User = Depends(require_verified),
):
    stmt = (
        select(Gear)
        .where(Gear.owner_id == user.id, Gear.is_active.is_(True))
        .options(selectinload(Gear.images))
        .order_by(Gear.id.desc())
    )
    return [to_card(g) for g in db.scalars(stmt).all()]


@router.post("", response_model=GearCard, status_code=201)
def create_gear(
    payload: GearCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_verified),
):
    gear = Gear(
        owner_id=user.id,
        name=payload.name,
        category=payload.category,
        summary=payload.summary,
        condition=payload.condition,
        price_per_day=payload.price_per_day,
        pickup_location=payload.pickup_location,
        latitude=payload.latitude if payload.longitude is not None else None,
        longitude=payload.longitude if payload.latitude is not None else None,
        available_from=payload.available_from,
        available_until=payload.available_until,
    )
    gear.images = [GearImage(url=u, position=i) for i, u in enumerate(payload.image_urls)]
    gear.specs = [GearSpec(name=s.name, value=s.value) for s in payload.specs]
    gear.items = [GearItem(name=n) for n in payload.items]
    db.add(gear)
    db.commit()
    db.refresh(gear)
    return to_card(gear)


class GearUpdate(BaseModel):
    """Sama seperti dialog Edit gear di Android: nama, harga, lokasi, dan deskripsi singkat."""

    model_config = ConfigDict(str_strip_whitespace=True)

    name: str = Field(min_length=1, max_length=150)
    price_per_day: int = Field(ge=1, le=10_000_000)
    pickup_location: str = Field(min_length=1, max_length=200)
    summary: str = Field(default="", max_length=2000)


def owned_gear(db: Session, gear_id: int, user: User) -> Gear:
    gear = db.scalars(
        select(Gear).where(Gear.id == gear_id, Gear.is_active.is_(True))
    ).first()
    if gear is None:
        raise HTTPException(status_code=404, detail="Gear tidak ditemukan")
    if gear.owner_id != user.id:
        raise HTTPException(status_code=403, detail="Ini bukan gear milikmu")
    return gear


@router.put("/{gear_id}", response_model=GearCard)
def update_gear(
    gear_id: int,
    payload: GearUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(require_verified),
):
    gear = owned_gear(db, gear_id, user)
    if payload.pickup_location != gear.pickup_location:
        # Titik koordinat lama tidak berlaku lagi untuk lokasi baru (seperti di Android).
        gear.latitude = None
        gear.longitude = None
    gear.name = payload.name
    gear.price_per_day = payload.price_per_day
    gear.pickup_location = payload.pickup_location
    gear.summary = "\n".join(line.strip() for line in payload.summary.splitlines() if line.strip())
    db.commit()
    db.refresh(gear)
    return to_card(gear)


@router.delete("/{gear_id}", status_code=204)
def delete_gear(
    gear_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_verified),
):
    gear = owned_gear(db, gear_id, user)
    in_use = db.scalars(
        select(Rental.id).where(
            Rental.gear_id == gear.id, Rental.status.in_(("pending", "active"))
        )
    ).first()
    if in_use is not None:
        raise HTTPException(
            status_code=409,
            detail="Gear ini sedang disewa atau menunggu diambil, jadi belum bisa dihapus.",
        )
    # Dihapus lunak: riwayat sewa dan ulasan lama tetap utuh.
    gear.is_active = False
    db.commit()


@router.get("/{gear_id}", response_model=GearDetail)
def get_gear(
    gear_id: int,
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    stmt = (
        select(Gear)
        .where(Gear.id == gear_id, Gear.is_active.is_(True))
        .options(selectinload(Gear.images), selectinload(Gear.specs), selectinload(Gear.items))
    )
    gear = db.scalars(stmt).first()
    if gear is None:
        raise HTTPException(status_code=404, detail="Gear tidak ditemukan")

    owner = db.get(User, gear.owner_id)
    card = to_card(gear)
    return GearDetail(
        **card.model_dump(),
        latitude=gear.latitude,
        longitude=gear.longitude,
        condition=gear.condition,
        highlights=[line for line in (gear.summary or "").splitlines() if line.strip()],
        images=sorted_image_urls(gear),
        specs=[SpecOut(name=s.name, value=s.value) for s in gear.specs],
        items=[i.name for i in gear.items],
        available_from=gear.available_from,
        available_until=gear.available_until,
        owner=OwnerOut(
            id=owner.id,
            full_name=owner.full_name,
            verification_status=owner.verification_status,
        ),
    )


@router.get("/{gear_id}/bookings", response_model=list[BookedRange])
def gear_bookings(
    gear_id: int,
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    stmt = select(Rental).where(
        Rental.gear_id == gear_id,
        Rental.status.in_(("pending", "active")),
        Rental.end_date >= date.today(),
    )
    return [
        BookedRange(start_date=r.start_date, end_date=r.end_date)
        for r in db.scalars(stmt).all()
    ]

class ReviewOut(BaseModel):
    reviewer_name: str
    rating: int
    comment: str
    created_at: date


@router.get("/{gear_id}/reviews", response_model=list[ReviewOut])
def gear_reviews(
    gear_id: int,
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    stmt = (
        select(Review, User)
        .join(User, User.id == Review.reviewer_id)
        .where(Review.gear_id == gear_id, Review.target == "gear")
        .order_by(Review.id.desc())
        .limit(50)
    )
    return [
        ReviewOut(
            reviewer_name=reviewer.full_name,
            rating=review.rating,
            comment=review.comment,
            created_at=review.created_at.date(),
        )
        for review, reviewer in db.execute(stmt).all()
    ]