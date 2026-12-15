# R. Premadasa International Cricket Stadium — 3D Sky-View Ticket Booking Platform

An interactive 3D aerial-to-seat cricket stadium ticketing platform modeled after **R. Premadasa International Cricket Stadium (Khettarama, Colombo, Sri Lanka)**.

## Key Features
- **Interactive 3D Sky View (Next.js + Three.js / React Three Fiber)**:
  - Faithful 3D model of R. Premadasa Stadium: striped cricket outfield, 22-yard pitch & stumps, LED perimeter ring, Main Pavilion with white peaked tensile roof canopies, Sri Lanka Royal Blue & Golden Yellow tiered stands, sweeping curved corrugated roofs, arched main entrance building, Giant Digital LED Scoreboard, and 4 tall floodlight towers.
  - Authentic Colombo environment: **Colombo Lotus Tower (Nelum Kuluna)** rising behind the Main Pavilion, Khettarama canal/waterway, outdoor cricket practice nets, tropical trees, parking plaza, and twinkling Colombo cityscape.
  - Toggleable **Night Floodlights** and **Colombo Golden Sunset** atmosphere.
- **Seamless 3-Stage Camera Flow (`Aerial` → `Section` → `First-Person Seat View`)**:
  - Hover any of the 12 stands from the sky for live availability and pricing callouts.
  - Click a stand to fly smoothly into curved rows of individual 3D seats.
  - Click **View From Seat** (or double-click any seat) to sit at eye-level and drag 360° around the pitch, floodlights, scoreboard, and Lotus Tower.
- **Node.js + Express.js + SQL Database (`node:sqlite` WAL Mode)**:
  - Relational SQL schema (`users`, `matches`, `sections`, `seats`, `seat_holds`, `bookings`, `booking_seats`, `payments`) with `FOREIGN KEY` and `UNIQUE(match_id, seat_id)` constraints preventing double bookings at the database level.
  - Atomic 10-minute SQL seat locking during checkout.
- **JWT User Accounts & Security**:
  - Account registration, sign-in, profile management, and booking history (`/account`).
  - `bcryptjs` password hashing, signed JWT (`HttpOnly` cookie + Bearer token), Helmet security headers, CORS, Zod schema validation, and rate limiting.
- **PCI-Style Secure Payment Gateway (`PremadasaPay 3DS`)**:
  - Server-side authoritative SQL pricing, Luhn card number validation, idempotency keys, HMAC-SHA256 payload signatures, and **3D-Secure 6-digit OTP verification**.
  - Raw card numbers and CVVs are never stored in SQL.
  - Generates cryptographically signed **QR Match E-Tickets** with print support.

## Quick Start
1. **Start Backend API (Port 5000)**:
   ```bash
   npm run dev:backend
   ```
2. **Start Next.js Frontend (Port 3000)**:
   ```bash
   npm run dev:frontend
   ```
3. Open `http://localhost:3000`.

### Demo Credentials
- **Email**: `demo@premadasa.lk`
- **Password**: `Cricket@2026`
- **Test Card**: Click **"Fill Test Visa Card"** inside the checkout modal (`4242 4242 4242 4242`) and use the displayed sandbox 3D-Secure OTP code.
