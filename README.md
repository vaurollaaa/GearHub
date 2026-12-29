# GearHub Web

A peer-to-peer camera gear rental marketplace for university students: rent gear from other students, or list your own and earn from it. This is the **web version** of the GearHub Android app (team project, [aishareissani/GearHub](https://github.com/aishareissani/GearHub)), built to behave the same way as the app while using a responsive website layout.

**Live demo:** https://gearhub-web-theta.vercel.app

## Screenshots

| Home | Rent request |
|---|---|
| ![Home](docs/screenshots/home.png) | ![Rent request](docs/screenshots/rent-request.png) |
| **Owner activity (handover code and QR)** | **Profile and wallet** |
| ![Owner activity](docs/screenshots/owner-activity.png) | ![Profile](docs/screenshots/profile.png) |

The layout switches to a phone-style layout with a bottom navigation bar on narrow screens.

## Features

- **Student verification:** register with a campus email (`.ac.id`), then verify with a student ID (KTM) photo and a selfie before renting or listing.
- **Browse and search:** categories, text search, filters, sorting, and "nearby" gear based on a chosen service area or GPS (OpenStreetMap map).
- **Rent flow:** pick pickup and return dates against the gear's availability and existing bookings, see a price breakdown, pay with GearHub balance, QRIS, or virtual account.
- **Wallet with a ledger:** every balance change (payment, deposit refund, payout, compensation) is recorded as an append-only ledger entry (entries are only ever added, never edited or deleted by the app). The production database also has a trigger that rejects updates and deletes on the ledger table.
- **Deposit escrow:** a fixed deposit is held until the owner confirms the return, with partial refund or dispute resolution when gear is damaged or incomplete.
- **Pickup and return handover:** condition check with photos and a checklist. The renter enters the owner's 6-digit code or scans the owner's QR code (camera works on phone, HTTPS required). Five wrong attempts lock the code for 15 minutes.
- **Two-way reviews:** renters review gear, owners review renters.
- **Owner tools:** add, edit and delete gear (multi-step form with photos, specs, items, availability, price, location), incoming requests, and earnings summary.
- **Responsive UI:** a phone layout that follows the Android app's screens, and a laptop layout with a sidebar and wider grids.

## Business rules

| Rule | Value |
|---|---|
| Service fee | Rp5.000 per rental |
| Deposit | Rp100.000, always taken from GearHub balance |
| Maximum rental length | 14 days |
| Gear price range | Rp10.000 to Rp1.000.000 per day |
| Handover code | 6 digits, locked 15 minutes after 5 failed attempts |
| QR payload | `gearhub:pickup:{rentalId}:{code}` (same as the Android app) |

## Tech stack

| Layer | Tools |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS v4, React Router, Leaflet, qrcode, jsQR |
| Backend | FastAPI, SQLAlchemy 2, Pydantic 2, JWT (PyJWT), bcrypt |
| Database | PostgreSQL (Neon) |
| Image storage | Cloudinary (unsigned uploads from the browser) |
| Hosting | Vercel (frontend and backend) |

## Project structure

```
backend/    FastAPI app: auth, gears, rentals, wallet, verification, ledger, seed scripts
frontend/   React app: pages, components, lib (API client, search, dates, QR, validators)
```

## Running locally

### Backend

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate          # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
```

Create `backend/.env`:

```
DATABASE_URL=postgresql+psycopg://USER:PASSWORD@HOST/DBNAME
JWT_SECRET=a-long-random-string
```

Create the tables (the full schema is generated from `models.py`):

```bash
python create_tables.py
```

Optional sample data. `seed.py` recreates the sample owners and gears (it deletes any existing `@seed.gearhub.ac.id` accounts and their gears first, so run it on a fresh database); `seed_reviews.py` is safe to re-run:

```bash
python seed.py
python seed_reviews.py
```

Start the API:

```bash
uvicorn main:app --reload
```

### Frontend

```bash
cd frontend
npm install
```

Create `frontend/.env`:

```
VITE_API_URL=http://localhost:8000
```

```bash
npm run dev
```

Open http://localhost:5173. The camera for QR scanning only works on `localhost` or HTTPS.

## Demo accounts

Two ready-made accounts so you can try both sides of a rental. Open each one in a separate browser window (or a private window).

| Role | Email | Password |
|---|---|---|
| Renter | `demo.penyewa@student.umn.ac.id` | `GearHub2026` |
| Owner | `demo.pemilik@student.umn.ac.id` | `GearHub2026` |

Suggested walkthrough:

1. **Renter:** open a gear, choose dates, and pay with GearHub balance. Both accounts start with Rp250.000, so pick a short rental of a lower-priced gear (the Rp100.000 deposit is also taken from the balance).
2. **Owner:** open *Activity > Disewakan* to see the request, the 6-digit handover code, and the QR code.
3. **Renter:** open the rental, take the "before" condition photos, and enter the code (or scan the QR on a phone).
4. **Renter:** return the gear with "after" photos. **Owner:** review the return and confirm; the deposit goes back to the renter and the payout goes to the owner.
5. Both sides can leave a review.

Registering a new account is also open, but verification asks for a student ID (KTM) photo and a selfie. Demo data may be reset from time to time.

## Notes

- Offline mode and sync status from the Android app are intentionally not ported, since the web app is always online.
- Sample gear photos in `frontend/public/gears` are static assets; photos uploaded by users go to Cloudinary and only their URLs are stored in the database.
