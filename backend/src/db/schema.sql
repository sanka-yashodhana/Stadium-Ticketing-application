-- ============================================================================
-- R. Premadasa International Cricket Stadium - Official 35,000-Seat SQL Schema
-- Compatible with SQLite3 (Node built-in node:sqlite) and standard SQL
-- ============================================================================

PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;

-- 1. Users & Accounts
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  uuid TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT,
  nic_or_passport TEXT,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'USER' CHECK (role IN ('USER', 'ADMIN')),
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. Cricket Matches at R. Premadasa Stadium
CREATE TABLE IF NOT EXISTS matches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL,
  home_team TEXT NOT NULL,
  home_code TEXT NOT NULL,
  away_team TEXT NOT NULL,
  away_code TEXT NOT NULL,
  format TEXT NOT NULL CHECK (format IN ('ODI', 'T20I', 'TEST', 'LPL')),
  match_date TEXT NOT NULL,
  start_time TEXT NOT NULL,
  gates_open TEXT NOT NULL,
  lighting_mode TEXT NOT NULL DEFAULT 'sunset' CHECK (lighting_mode IN ('sunset', 'night')),
  status TEXT NOT NULL DEFAULT 'ON_SALE' CHECK (status IN ('ON_SALE', 'SELLING_FAST', 'SOLD_OUT', 'COMPLETED')),
  price_multiplier REAL NOT NULL DEFAULT 1.0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 3. Official R. Premadasa Stadium Enclosures & Tiers (Total = 35,000 Seats)
CREATE TABLE IF NOT EXISTS sections (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  display_number TEXT NOT NULL,
  name TEXT NOT NULL,
  stand_group TEXT NOT NULL,
  tier TEXT NOT NULL CHECK (tier IN ('LOWER', 'UPPER', 'PAVILION', 'VIP')),
  is_ac INTEGER NOT NULL DEFAULT 0,
  roof_covered INTEGER NOT NULL DEFAULT 1,
  base_price_lkr INTEGER NOT NULL,
  color_hex TEXT NOT NULL,
  accent_hex TEXT NOT NULL,
  sightline_note TEXT NOT NULL,
  gate_entry TEXT NOT NULL,
  angle_start REAL NOT NULL,
  angle_end REAL NOT NULL,
  radius_inner REAL NOT NULL,
  radius_outer REAL NOT NULL,
  elevation_base REAL NOT NULL,
  elevation_top REAL NOT NULL,
  rows_count INTEGER NOT NULL,
  seats_per_row INTEGER NOT NULL,
  bays_count INTEGER NOT NULL DEFAULT 6
);

-- 4. All 35,000 Individual Addressable 3D Seats
CREATE TABLE IF NOT EXISTS seats (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  section_id INTEGER NOT NULL,
  bay_number INTEGER NOT NULL DEFAULT 1,
  bay_label TEXT NOT NULL DEFAULT 'Block 1',
  row_label TEXT NOT NULL,
  row_index INTEGER NOT NULL,
  seat_number INTEGER NOT NULL,
  seat_code TEXT NOT NULL UNIQUE,
  is_aisle INTEGER NOT NULL DEFAULT 0,
  price_delta_lkr INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (section_id) REFERENCES sections(id) ON DELETE CASCADE,
  UNIQUE (section_id, row_index, seat_number)
);

CREATE INDEX IF NOT EXISTS idx_seats_section ON seats(section_id);
CREATE INDEX IF NOT EXISTS idx_seats_section_bay ON seats(section_id, bay_number);

-- 5. Temporary Atomic Seat Holds (10-minute checkout lock)
CREATE TABLE IF NOT EXISTS seat_holds (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  hold_token TEXT NOT NULL,
  match_id INTEGER NOT NULL,
  seat_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  expires_at DATETIME NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
  FOREIGN KEY (seat_id) REFERENCES seats(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE (match_id, seat_id)
);

CREATE INDEX IF NOT EXISTS idx_seat_holds_match ON seat_holds(match_id);
CREATE INDEX IF NOT EXISTS idx_seat_holds_token ON seat_holds(hold_token);

-- 6. Confirmed Bookings / Orders
CREATE TABLE IF NOT EXISTS bookings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  booking_ref TEXT NOT NULL UNIQUE,
  user_id INTEGER NOT NULL,
  match_id INTEGER NOT NULL,
  subtotal_lkr INTEGER NOT NULL,
  service_fee_lkr INTEGER NOT NULL,
  total_lkr INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'CONFIRMED' CHECK (status IN ('PENDING', 'CONFIRMED', 'CANCELLED', 'REFUNDED')),
  qr_signature TEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT,
  FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings(user_id);

-- 7. Booked Seats (SQL UNIQUE(match_id, seat_id) prevents double bookings)
CREATE TABLE IF NOT EXISTS booking_seats (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  booking_id INTEGER NOT NULL,
  match_id INTEGER NOT NULL,
  seat_id INTEGER NOT NULL,
  price_paid_lkr INTEGER NOT NULL,
  ticket_code TEXT NOT NULL UNIQUE,
  FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
  FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
  FOREIGN KEY (seat_id) REFERENCES seats(id) ON DELETE RESTRICT,
  UNIQUE (match_id, seat_id)
);

CREATE INDEX IF NOT EXISTS idx_booking_seats_match ON booking_seats(match_id);
CREATE INDEX IF NOT EXISTS idx_booking_seats_booking ON booking_seats(booking_id);

-- 8. Secure Payment Transactions (PCI-tokenized)
CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  payment_intent_id TEXT NOT NULL UNIQUE,
  idempotency_key TEXT NOT NULL UNIQUE,
  booking_id INTEGER,
  user_id INTEGER NOT NULL,
  match_id INTEGER NOT NULL,
  hold_token TEXT NOT NULL,
  amount_lkr INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'LKR',
  gateway TEXT NOT NULL DEFAULT 'PREMADASA_PAY_3DS',
  payment_method TEXT NOT NULL,
  card_brand TEXT,
  card_last4 TEXT,
  three_ds_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (three_ds_status IN ('PENDING', 'CHALLENGE_REQUIRED', 'VERIFIED', 'FAILED')),
  otp_hash TEXT,
  status TEXT NOT NULL DEFAULT 'REQUIRES_CONFIRMATION' CHECK (status IN ('REQUIRES_CONFIRMATION', 'REQUIRES_3DS', 'SUCCEEDED', 'FAILED', 'CANCELLED')),
  hmac_signature TEXT NOT NULL,
  failure_reason TEXT,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  confirmed_at DATETIME,
  FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE SET NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT,
  FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_payments_intent ON payments(payment_intent_id);
CREATE INDEX IF NOT EXISTS idx_payments_user ON payments(user_id);
