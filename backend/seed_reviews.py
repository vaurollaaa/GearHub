"""Menambahkan ulasan awal untuk gear contoh supaya cocok dengan rating yang sudah tampil.

Jalankan sekali dari folder backend (venv aktif):  python seed_reviews.py
Aman dijalankan ulang: gear yang sudah punya ulasan awal dilewati.
"""

import random
import secrets
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from database import engine
from models import Gear, Review, User

SEED_DOMAIN = "@seed.gearhub.ac.id"
CAMPUS = "Universitas Multimedia Nusantara"

FIRST_NAMES = ["Daniel", "Sophia", "Marcus", "Chloe", "Nathan", "Grace", "Lucas", "Hannah"]
LAST_NAMES = ["Foster", "Reed", "Hayes"]

COMMENTS = {
    5: [
        "Gear dalam kondisi sangat baik dan sesuai deskripsi. Pemilik ramah dan tepat waktu.",
        "Hasilnya memuaskan, kelengkapan lengkap. Pasti sewa lagi.",
        "Proses pickup cepat dan mudah. Rekomendasi buat project kampus.",
        "Kondisi mulus, terawat banget. Terima kasih!",
        "Sangat membantu buat shooting akhir pekan. Harganya juga masuk akal.",
    ],
    4: [
        "Bagus dan berfungsi normal, hanya ada sedikit bekas pemakaian.",
        "Sesuai ekspektasi, pickup agak molor sedikit tapi aman.",
        "Kondisi baik, baterai cukup untuk seharian.",
    ],
    3: [
        "Cukup oke, ada beberapa lecet kecil tapi fungsinya normal.",
        "Lumayan untuk harganya, kelengkapan sesuai daftar.",
    ],
}


def build_ratings(count: int, total: int, rng: random.Random) -> list[int]:
    """Buat `count` rating bulat 3-5 dengan jumlah mendekati `total`."""
    total = max(3 * count, min(5 * count, total))
    ratings = [5] * count
    deficit = 5 * count - total
    for i in range(count):
        cut = min(deficit, 2)
        ratings[i] -= cut
        deficit -= cut
    rng.shuffle(ratings)
    return ratings


def get_reviewer_pool(db: Session) -> list[User]:
    pool = []
    for first in FIRST_NAMES:
        for last in LAST_NAMES:
            email = f"{first}.{last}{SEED_DOMAIN}".lower()
            user = db.scalars(select(User).where(User.email == email)).first()
            if user is None:
                user = User(
                    full_name=f"{first} {last}",
                    email=email,
                    password_hash="!" + secrets.token_hex(24),  # tidak bisa dipakai login
                    campus=CAMPUS,
                    verification_status="verified",
                )
                db.add(user)
            pool.append(user)
    db.flush()
    return pool


def main() -> None:
    with Session(engine) as db:
        pool = get_reviewer_pool(db)

        gears = db.scalars(
            select(Gear)
            .join(User, User.id == Gear.owner_id)
            .where(User.email.like(f"%{SEED_DOMAIN}"))
            .order_by(Gear.id)
        ).all()

        for gear in gears:
            existing = db.scalars(select(Review).where(Review.gear_id == gear.id)).all()
            if any(r.rental_id is None for r in existing):
                print(f"- {gear.name}: sudah punya ulasan awal, dilewati")
                continue

            real = [r for r in existing if r.rental_id is not None]
            seeded_count = gear.rating_count - len(real)
            if seeded_count <= 0:
                print(f"- {gear.name}: rating {gear.rating_count} ulasan, tidak ada yang perlu dibuat")
                continue

            target_total = round(gear.rating_avg * gear.rating_count) - sum(r.rating for r in real)
            rng = random.Random(gear.id)
            ratings = build_ratings(seeded_count, target_total, rng)

            candidates = [u for u in pool if u.id != gear.owner_id]
            reviewers = [candidates[i % len(candidates)] for i in range(seeded_count)]
            rng.shuffle(reviewers)

            for reviewer, rating in zip(reviewers, ratings):
                comment = rng.choice(COMMENTS[rating]) if rng.random() < 0.7 else ""
                db.add(
                    Review(
                        rental_id=None,
                        gear_id=gear.id,
                        reviewer_id=reviewer.id,
                        rating=rating,
                        comment=comment,
                        created_at=datetime.now(timezone.utc) - timedelta(days=rng.randint(3, 120)),
                    )
                )

            db.flush()
            all_ratings = [r.rating for r in db.scalars(select(Review).where(Review.gear_id == gear.id))]
            before = f"{gear.rating_avg} ({gear.rating_count})"
            gear.rating_count = len(all_ratings)
            gear.rating_avg = round(sum(all_ratings) / len(all_ratings), 2)
            print(f"- {gear.name}: {before} -> {gear.rating_avg} ({gear.rating_count})")

        db.commit()
    print("Selesai.")


if __name__ == "__main__":
    main()