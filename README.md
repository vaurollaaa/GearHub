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

## App flow

Main navigation and the rental lifecycle, from sign-up to review (the diagram renders on GitHub).

```mermaid
flowchart TD
    subgraph Auth["Sign in"]
        Register["Register<br/>/daftar"] --> Login["Login<br/>/login"]
    end
    Login --> Home

    subgraph Browse["Browse"]
        Home["Home<br/>/beranda"] --> Search["Search + filters<br/>/pencarian"]
        Home --> Detail
        Search --> Detail["Gear detail<br/>/gear/:id"]
    end

    Home --> Profile["Profile<br/>/profil"]
    Profile --> Verify["Verify student ID + selfie<br/>/verifikasi"]
    Profile --> Wallet["Wallet + ledger<br/>/saldo"]

    subgraph Renter["Renter"]
        Detail --> Request["Rent request<br/>dates + phone"]
        Request --> Pay["Payment<br/>wallet / QRIS / VA"]
        Pay --> Done["Success screen"]
        Done --> Activity["Activity<br/>/aktivitas"]
        Activity --> Before["Condition check (before)<br/>enter 6-digit code or scan QR"]
        Before --> Use["Rental in progress"]
        Use --> After["Condition check (after)<br/>return photos + checklist"]
    end

    subgraph Owner["Owner"]
        Profile --> MyGears["My gear<br/>/gear-saya"]
        MyGears --> Add["Add / edit gear<br/>4-step form"]
        Activity --> Incoming["Incoming requests<br/>handover code + QR"]
        After --> Review["Review return<br/>approve or dispute"]
    end

    Review --> Payout["Deposit refund + owner payout<br/>(ledger entries)"]
    Payout --> Rate["Two-way reviews"]
    Verify -. required before renting or listing .-> Request
    Verify -. required .-> Add
```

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

## How it was built

The web app was built as a port of our team's Android app, following the same screens and rental rules.

```mermaid
flowchart LR
    A[1. Plan<br/>study Android app,<br/>list screens and rules] --> B[2. Database<br/>schema in SQLAlchemy,<br/>Neon PostgreSQL]
    B --> C[3. Backend<br/>FastAPI, JWT auth,<br/>gears, rentals, wallet]
    C --> D[4. Frontend<br/>React pages connected<br/>to the API]
    D --> E[5. Rental lifecycle<br/>code and QR, condition check,<br/>escrow, reviews]
    E --> F[6. Extras<br/>OpenStreetMap, camera QR,<br/>Cloudinary photos]
    F --> G[7. Responsive UI<br/>Android look on phone,<br/>sidebar layout on laptop]
    G --> H[8. Release<br/>test, clean data,<br/>deploy on Vercel]
```

1. **Plan:** studied the Android app (screens, rental rules, money flow) and listed what to port. Offline mode and sync were left out on the web.
2. **Data model:** designed the schema (users, gears, rentals, condition checks, reviews, wallet ledger) and hosted it on Neon PostgreSQL.
3. **Backend API:** FastAPI with JWT auth, gear listing and search, student verification, rental requests, payment and wallet endpoints.
4. **Frontend:** React pages for sign in, home, search, detail, rent request, payment and activity, using a small fetch client and route guards.
5. **Rental lifecycle:** handover code and QR, before and after condition checks with photos, deposit escrow, payouts and refunds in the ledger, two-way reviews.
6. **Extras:** service area and distance, OpenStreetMap, QR scanning with the phone camera, photo uploads to Cloudinary.
7. **Responsive UI:** phones follow the Android screens, laptops get a sidebar layout with wider grids.
8. **Release:** end-to-end testing, test data cleanup, README, deployment.

## How the pieces talk to each other

```mermaid
flowchart LR
    U[User browser] -->|loads app| FE[Frontend on Vercel<br/>React + Vite]
    FE -->|/api/* rewrite| BE[Backend on Vercel<br/>FastAPI]
    BE -->|SQLAlchemy| DB[(Neon PostgreSQL)]
    FE -->|unsigned upload| CL[Cloudinary<br/>user photos]
    BE -.->|JWT in Authorization header| FE
```

- The browser only talks to the frontend domain. `frontend/vercel.json` forwards `/api/*` to the backend, so there are no cross-origin calls in production.
- The backend is the only part that touches the database. It reads `DATABASE_URL` for the Neon connection and signs login tokens with `JWT_SECRET`.
- Money moves are written as append-only ledger entries, so balances can always be traced.
- Photos go straight from the browser to Cloudinary, and only the resulting URL is saved in the database.

## Deployment

| Part | Where | Notes |
|---|---|---|
| Frontend | Vercel (project root `frontend`) | `frontend/vercel.json` rewrites every route to `index.html` (single-page app) and proxies `/api/*` to the backend |
| Backend | Vercel (separate project, root `backend`) | Environment variables set in the Vercel dashboard: `DATABASE_URL`, `JWT_SECRET` |
| Database | Neon (PostgreSQL) | Connection string supplied through `DATABASE_URL` |
| Images | Cloudinary | Unsigned upload preset used directly from the browser |

Before going live: the frontend origin is added to the CORS list in `backend/main.py`, the Neon tables are created, and test data is cleared. To redeploy, push to the connected branch and Vercel builds both projects automatically.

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

