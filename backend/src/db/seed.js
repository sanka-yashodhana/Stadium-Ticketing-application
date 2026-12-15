require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { db, initSchema, runTransaction } = require('./database');

const DEG = Math.PI / 180;

/**
 * Official R. Premadasa International Cricket Stadium (Khettarama, Colombo)
 * 15 Official Enclosures, Tiers & Corporate Boxes A1-A23
 * Exact total capacity = 35,000 addressable 3D seats!
 *
 * Orientation matches Official SLC Seating Plan & Real Aerial Footage:
 * - East-West Pitch between South Stand (Left, 174 deg) and North Stand A/C (Right, 8 deg)
 * - Grand Stand & Grand Stand Top Level at Gate 2 (Top / North-West, 272 deg)
 * - Block A + A/C Corporate Boxes A1-A23 at Gate 1 (Top-Right, 321 deg)
 * - Block C at Gate 6 & Gate 7 (Bottom-Right foreground, 58 deg)
 * - Giant Scoreboard between Block D & Block C (89.5 deg)
 * - Block D at Gate 5 (Bottom-Left foreground, 120 deg)
 * - Block B (Non A/C) at Gate 3 (Top-Left, 224.5 deg)
 */
const SECTIONS = [
  // 1-2. GRAND STAND PAVILION (Gate 2) — Total: 3,890 seats
  {
    code: 'GS-LOWER',
    display_number: 'G1',
    name: 'Grand Stand · VIP & Members Lower',
    stand_group: 'Grand Stand (Gate 2)',
    tier: 'PAVILION',
    is_ac: 1,
    roof_covered: 1,
    base_price_lkr: 12500,
    color_hex: '#1e3a8a',
    accent_hex: '#f59e0b',
    sightline_note: 'Prime mid-wicket pavilion enclosure below VIP hospitality glass boxes',
    gate_entry: 'Gate 2 · Grand Stand Entrance',
    angle_start: 250 * DEG,
    angle_end: 294 * DEG,
    radius_inner: 43.2,
    radius_outer: 50.6,
    elevation_base: 1.8,
    elevation_top: 6.8,
    rows_count: 15,
    seats_per_row: 98, // 1,470 seats
    bays_count: 4,
  },
  {
    code: 'GS-TOP',
    display_number: 'G2',
    name: 'Grand Stand · Top Level',
    stand_group: 'Grand Stand (Gate 2)',
    tier: 'UPPER',
    is_ac: 0,
    roof_covered: 1,
    base_price_lkr: 10000,
    color_hex: '#f59e0b',
    accent_hex: '#1e3a8a',
    sightline_note: 'High panoramic deck above 2 floors of VIP boxes under space-frame truss roof',
    gate_entry: 'Gate 2 · Grand Stand Escalator',
    angle_start: 250 * DEG,
    angle_end: 294 * DEG,
    radius_inner: 51.8,
    radius_outer: 61.6,
    elevation_base: 13.4,
    elevation_top: 20.8,
    rows_count: 22,
    seats_per_row: 110, // 2,420 seats
    bays_count: 4,
  },

  // 3-5. BLOCK A + A/C CORPORATE BOXES A1-A23 (Gate 1) — Total: 4,620 seats
  {
    code: 'A-LOWER',
    display_number: 'A1',
    name: 'A Lower · Non A/C',
    stand_group: 'Block A (Gate 1)',
    tier: 'LOWER',
    is_ac: 0,
    roof_covered: 0,
    base_price_lkr: 3500,
    color_hex: '#1d4ed8',
    accent_hex: '#f59e0b',
    sightline_note: 'Close boundary action adjacent to Grand Stand & players pavilion',
    gate_entry: 'Gate 1 · Khettarama VIP Road',
    angle_start: 298 * DEG,
    angle_end: 344 * DEG,
    radius_inner: 43.0,
    radius_outer: 50.5,
    elevation_base: 1.2,
    elevation_top: 6.2,
    rows_count: 16,
    seats_per_row: 110, // 1,760 seats
    bays_count: 5,
  },
  {
    code: 'A-UPPER',
    display_number: 'A2',
    name: 'A Upper · Non A/C Covered',
    stand_group: 'Block A (Gate 1)',
    tier: 'UPPER',
    is_ac: 0,
    roof_covered: 1,
    base_price_lkr: 5000,
    color_hex: '#f59e0b',
    accent_hex: '#1d4ed8',
    sightline_note: 'Elevated covered tier directly beneath Corporate Boxes A1–A23',
    gate_entry: 'Gate 1 · Block A Ramp',
    angle_start: 298 * DEG,
    angle_end: 344 * DEG,
    radius_inner: 50.2,
    radius_outer: 58.4,
    elevation_base: 8.2,
    elevation_top: 13.9,
    rows_count: 20,
    seats_per_row: 120, // 2,400 seats
    bays_count: 5,
  },
  {
    code: 'CORP-BOX',
    display_number: 'VIP',
    name: 'A/C Corporate Boxes (A1–A23)',
    stand_group: 'Corporate Suites (Gate 1)',
    tier: 'VIP',
    is_ac: 1,
    roof_covered: 1,
    base_price_lkr: 25000,
    color_hex: '#0d9488',
    accent_hex: '#facc15',
    sightline_note: '23 Air-Conditioned private glass suites (A1–A23) · Hospitality & balcony seating',
    gate_entry: 'Gate 1 · Corporate Hospitality Lift',
    angle_start: 298 * DEG,
    angle_end: 344 * DEG,
    radius_inner: 58.6,
    radius_outer: 62.2,
    elevation_base: 14.5,
    elevation_top: 16.8,
    rows_count: 4,
    seats_per_row: 115, // 23 boxes x 20 seats = 460 seats
    bays_count: 23,
  },

  // 6-7. NORTH STAND (A/C) (Gate 8 — Northern Bowling End) — Total: 3,980 seats
  {
    code: 'NORTH-AC-L',
    display_number: 'N1',
    name: 'North Stand (A/C) · Lower',
    stand_group: 'North Stand A/C (Gate 8)',
    tier: 'PAVILION',
    is_ac: 1,
    roof_covered: 1,
    base_price_lkr: 8500,
    color_hex: '#7c3aed',
    accent_hex: '#f59e0b',
    sightline_note: 'Air-conditioned straight-down-the-pitch view behind northern bowler arm',
    gate_entry: 'Gate 8 · North A/C Entrance',
    angle_start: 348 * DEG,
    angle_end: 388 * DEG,
    radius_inner: 43.4,
    radius_outer: 50.8,
    elevation_base: 1.6,
    elevation_top: 6.6,
    rows_count: 16,
    seats_per_row: 105, // 1,680 seats
    bays_count: 5,
  },
  {
    code: 'NORTH-AC-U',
    display_number: 'N2',
    name: 'North Stand (A/C) · Upper',
    stand_group: 'North Stand A/C (Gate 8)',
    tier: 'UPPER',
    is_ac: 1,
    roof_covered: 1,
    base_price_lkr: 9500,
    color_hex: '#1e3a8a',
    accent_hex: '#f59e0b',
    sightline_note: 'Air-conditioned upper glass lounge & covered balcony directly behind wicket',
    gate_entry: 'Gate 8 · North A/C Concourse',
    angle_start: 348 * DEG,
    angle_end: 388 * DEG,
    radius_inner: 51.0,
    radius_outer: 60.8,
    elevation_base: 8.6,
    elevation_top: 15.0,
    rows_count: 20,
    seats_per_row: 115, // 2,300 seats
    bays_count: 5,
  },

  // 8-9. BLOCK C (Gate 6 & Gate 7) — Total: 6,700 seats
  {
    code: 'C-LOWER',
    display_number: 'C1',
    name: 'C Lower · Concrete Cement Steps',
    stand_group: 'Block C (Gate 6 & 7)',
    tier: 'LOWER',
    is_ac: 0,
    roof_covered: 0,
    base_price_lkr: 2500,
    color_hex: '#94a3b8',
    accent_hex: '#64748b',
    sightline_note: 'Authentic open concrete cement terrace steps · Iconic papare band stand along mid-wicket boundary',
    gate_entry: 'Gate 6 & Gate 7 · East Concourse',
    angle_start: 32 * DEG,
    angle_end: 84 * DEG,
    radius_inner: 43.0,
    radius_outer: 50.8,
    elevation_base: 1.2,
    elevation_top: 6.4,
    rows_count: 20,
    seats_per_row: 140, // 2,800 terrace spots
    bays_count: 6,
  },
  {
    code: 'C-UPPER',
    display_number: 'C2',
    name: 'C Upper · Covered Space-Frame',
    stand_group: 'Block C (Gate 6 & 7)',
    tier: 'UPPER',
    is_ac: 0,
    roof_covered: 1,
    base_price_lkr: 4000,
    color_hex: '#1e3a8a',
    accent_hex: '#f59e0b',
    sightline_note: 'Sweeping shaded upper tier facing Grand Stand Pavilion across the 22-yard pitch',
    gate_entry: 'Gate 6 & Gate 7 · Upper Ramp',
    angle_start: 32 * DEG,
    angle_end: 84 * DEG,
    radius_inner: 50.2,
    radius_outer: 61.4,
    elevation_base: 8.2,
    elevation_top: 15.8,
    rows_count: 26,
    seats_per_row: 150, // 3,900 seats
    bays_count: 6,
  },

  // 10-11. BLOCK D (Gate 5, Left of Giant Scoreboard) — Total: 5,700 seats
  {
    code: 'D-LOWER',
    display_number: 'D1',
    name: 'D Lower · Concrete Cement Steps',
    stand_group: 'Block D (Gate 5)',
    tier: 'LOWER',
    is_ac: 0,
    roof_covered: 0,
    base_price_lkr: 2500,
    color_hex: '#94a3b8',
    accent_hex: '#64748b',
    sightline_note: 'Authentic open concrete cement terrace steps beside the Giant Digital Scoreboard',
    gate_entry: 'Gate 5 · Scoreboard Plaza',
    angle_start: 95 * DEG,
    angle_end: 145 * DEG,
    radius_inner: 43.0,
    radius_outer: 50.8,
    elevation_base: 1.2,
    elevation_top: 6.4,
    rows_count: 18,
    seats_per_row: 130, // 2,340 terrace spots
    bays_count: 6,
  },
  {
    code: 'D-UPPER',
    display_number: 'D2',
    name: 'D Upper · Covered Space-Frame',
    stand_group: 'Block D (Gate 5)',
    tier: 'UPPER',
    is_ac: 0,
    roof_covered: 1,
    base_price_lkr: 4000,
    color_hex: '#f59e0b',
    accent_hex: '#1e3a8a',
    sightline_note: 'Covered elevated sightlines overlooking square-leg, pitch & Grand Stand',
    gate_entry: 'Gate 5 · Block D Upper Ramp',
    angle_start: 95 * DEG,
    angle_end: 145 * DEG,
    radius_inner: 50.2,
    radius_outer: 61.4,
    elevation_base: 8.2,
    elevation_top: 15.8,
    rows_count: 24,
    seats_per_row: 140, // 3,360 seats
    bays_count: 6,
  },

  // 12-13. SOUTH STAND (Gate 4 — Southern Bowling End) — Total: 4,500 seats
  {
    code: 'SOUTH-L',
    display_number: 'S1',
    name: 'South Stand · Lower Bowl',
    stand_group: 'South Stand (Gate 4)',
    tier: 'LOWER',
    is_ac: 0,
    roof_covered: 1,
    base_price_lkr: 3000,
    color_hex: '#15803d',
    accent_hex: '#f59e0b',
    sightline_note: 'Classic straight bowler-arm cricket view from the Southern Sightscreen end',
    gate_entry: 'Gate 4 · South Concourse',
    angle_start: 149 * DEG,
    angle_end: 199 * DEG,
    radius_inner: 43.2,
    radius_outer: 50.8,
    elevation_base: 1.4,
    elevation_top: 6.5,
    rows_count: 18,
    seats_per_row: 110, // 1,980 seats
    bays_count: 5,
  },
  {
    code: 'SOUTH-U',
    display_number: 'S2',
    name: 'South Stand · Upper Deck',
    stand_group: 'South Stand (Gate 4)',
    tier: 'UPPER',
    is_ac: 0,
    roof_covered: 1,
    base_price_lkr: 4500,
    color_hex: '#1e3a8a',
    accent_hex: '#f59e0b',
    sightline_note: 'High straight-down-the-wicket perspective facing North A/C & Colombo skyline',
    gate_entry: 'Gate 4 · South Upper Escalator',
    angle_start: 149 * DEG,
    angle_end: 199 * DEG,
    radius_inner: 50.6,
    radius_outer: 61.0,
    elevation_base: 8.4,
    elevation_top: 15.4,
    rows_count: 21,
    seats_per_row: 120, // 2,520 seats
    bays_count: 5,
  },

  // 14-15. BLOCK B (Gate 3 — Non A/C) — Total: 5,610 seats
  {
    code: 'B-LOWER',
    display_number: 'B1',
    name: 'B Lower · Non A/C',
    stand_group: 'Block B (Gate 3)',
    tier: 'LOWER',
    is_ac: 0,
    roof_covered: 0,
    base_price_lkr: 3500,
    color_hex: '#f59e0b',
    accent_hex: '#1e3a8a',
    sightline_note: 'Close-up boundary seating right next to the Grand Stand & team dugouts',
    gate_entry: 'Gate 3 · West Canal Concourse',
    angle_start: 203 * DEG,
    angle_end: 246 * DEG,
    radius_inner: 43.0,
    radius_outer: 50.8,
    elevation_base: 1.2,
    elevation_top: 6.4,
    rows_count: 18,
    seats_per_row: 125, // 2,250 seats
    bays_count: 5,
  },
  {
    code: 'B-UPPER',
    display_number: 'B2',
    name: 'B Upper · Non A/C Covered',
    stand_group: 'Block B (Gate 3)',
    tier: 'UPPER',
    is_ac: 0,
    roof_covered: 1,
    base_price_lkr: 5000,
    color_hex: '#1e3a8a',
    accent_hex: '#f59e0b',
    sightline_note: 'Steep covered upper deck under steel space-frame roof beside Grand Stand',
    gate_entry: 'Gate 3 · Block B Upper Ramp',
    angle_start: 203 * DEG,
    angle_end: 246 * DEG,
    radius_inner: 50.2,
    radius_outer: 61.4,
    elevation_base: 8.2,
    elevation_top: 15.8,
    rows_count: 24,
    seats_per_row: 140, // 3,360 seats
    bays_count: 5,
  },
];

const MATCHES = [
  {
    code: 'SL-IND-ODI-2026',
    title: 'Sri Lanka vs India',
    subtitle: '2nd ODI · Day-Night International',
    home_team: 'Sri Lanka',
    home_code: 'SL',
    away_team: 'India',
    away_code: 'IND',
    format: 'ODI',
    match_date: '2026-12-20',
    start_time: '14:30 IST',
    gates_open: '11:30 IST',
    lighting_mode: 'sunset',
    status: 'SELLING_FAST',
    price_multiplier: 1.0,
  },
  {
    code: 'SL-AUS-T20-2026',
    title: 'Sri Lanka vs Australia',
    subtitle: '1st T20I · Night Floodlights',
    home_team: 'Sri Lanka',
    home_code: 'SL',
    away_team: 'Australia',
    away_code: 'AUS',
    format: 'T20I',
    match_date: '2026-12-27',
    start_time: '19:00 IST',
    gates_open: '16:00 IST',
    lighting_mode: 'night',
    status: 'ON_SALE',
    price_multiplier: 1.15,
  },
  {
    code: 'SL-ENG-ODI-2027',
    title: 'Sri Lanka vs England',
    subtitle: '3rd ODI · Series Decider',
    home_team: 'Sri Lanka',
    home_code: 'SL',
    away_team: 'England',
    away_code: 'ENG',
    format: 'ODI',
    match_date: '2027-01-10',
    start_time: '14:30 IST',
    gates_open: '11:30 IST',
    lighting_mode: 'sunset',
    status: 'ON_SALE',
    price_multiplier: 0.95,
  },
  {
    code: 'LPL-FINAL-2027',
    title: 'Colombo Strikers vs Galle Marvels',
    subtitle: 'Lanka Premier League · Grand Final',
    home_team: 'Colombo Strikers',
    home_code: 'CS',
    away_team: 'Galle Marvels',
    away_code: 'GM',
    format: 'LPL',
    match_date: '2027-01-24',
    start_time: '19:30 IST',
    gates_open: '16:30 IST',
    lighting_mode: 'night',
    status: 'SELLING_FAST',
    price_multiplier: 0.8,
  },
];

function getRowLabel(r) {
  if (r < 26) return String.fromCharCode(65 + r);
  return 'A' + String.fromCharCode(65 + (r - 26));
}

function seededRandom(seed) {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

function dropAllTables() {
  db.exec(`
    PRAGMA foreign_keys = OFF;
    DROP TABLE IF EXISTS payments;
    DROP TABLE IF EXISTS booking_seats;
    DROP TABLE IF EXISTS bookings;
    DROP TABLE IF EXISTS seat_holds;
    DROP TABLE IF EXISTS seats;
    DROP TABLE IF EXISTS sections;
    DROP TABLE IF EXISTS matches;
    DROP TABLE IF EXISTS users;
    PRAGMA foreign_keys = ON;
  `);
}

function seedDatabase(forceReset = false) {
  if (forceReset) {
    dropAllTables();
  } else {
    // Check if legacy schema (without bay_number) exists and auto-upgrade cleanly
    const hasSeatsTable = db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='seats'")
      .get();
    if (hasSeatsTable) {
      const cols = db.prepare('PRAGMA table_info(seats)').all();
      const hasBay = cols.some((c) => c.name === 'bay_number');
      if (!hasBay) {
        dropAllTables();
      }
    }
  }

  initSchema();

  const existingSeats = db.prepare('SELECT COUNT(*) AS count FROM seats').get();
  // Automatically upgrade any older <35000 seat database to the full 35,000-seat official schema!
  if (existingSeats.count === 35000) {
    console.log('Official 35,000-seat R. Premadasa database already seeded.');
    return;
  }

  if (existingSeats.count > 0 && existingSeats.count !== 35000) {
    console.log(`Upgrading SQL database from ${existingSeats.count} seats to official 35,000-seat capacity...`);
    dropAllTables();
    initSchema();
  }

  console.log('Seeding official 35,000-seat R. Premadasa International Cricket Stadium SQL database...');
  const t0 = Date.now();

  runTransaction(() => {
    // 1. Seed Demo User + Official Box Office Account
    const insertUser = db.prepare(`
      INSERT INTO users (uuid, full_name, email, phone, nic_or_passport, password_hash, role)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const demoHash = bcrypt.hashSync('Cricket@2026', 10);
    const fanHash = bcrypt.hashSync('SystemSeatHolder#2026', 10);

    const demoUserRes = insertUser.run(
      crypto.randomUUID(),
      'Sanka Perera',
      'demo@premadasa.lk',
      '+94 77 458 9201',
      '199624501823',
      demoHash,
      'USER'
    );

    const systemFanRes = insertUser.run(
      crypto.randomUUID(),
      'SLC Box Office Allocation',
      'boxoffice@srilankacricket.lk',
      '+94 11 268 1601',
      'SLC-OFFICIAL',
      fanHash,
      'ADMIN'
    );

    const systemUserId = Number(systemFanRes.lastInsertRowid);
    const demoUserId = Number(demoUserRes.lastInsertRowid);

    // 2. Seed Matches
    const insertMatch = db.prepare(`
      INSERT INTO matches (
        code, title, subtitle, home_team, home_code, away_team, away_code,
        format, match_date, start_time, gates_open, lighting_mode, status, price_multiplier
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const matchIds = [];
    for (const m of MATCHES) {
      const res = insertMatch.run(
        m.code, m.title, m.subtitle, m.home_team, m.home_code,
        m.away_team, m.away_code, m.format, m.match_date, m.start_time,
        m.gates_open, m.lighting_mode, m.status, m.price_multiplier
      );
      matchIds.push({ id: Number(res.lastInsertRowid), ...m });
    }

    // 3. Seed All 15 Official Enclosures & 35,000 Individual Seats
    const insertSection = db.prepare(`
      INSERT INTO sections (
        code, display_number, name, stand_group, tier, is_ac, roof_covered, base_price_lkr,
        color_hex, accent_hex, sightline_note, gate_entry,
        angle_start, angle_end, radius_inner, radius_outer,
        elevation_base, elevation_top, rows_count, seats_per_row, bays_count
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertSeat = db.prepare(`
      INSERT INTO seats (
        section_id, bay_number, bay_label, row_label, row_index, seat_number, seat_code, is_aisle, price_delta_lkr
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const allSeats = [];
    for (const s of SECTIONS) {
      const secRes = insertSection.run(
        s.code, s.display_number, s.name, s.stand_group, s.tier, s.is_ac, s.roof_covered,
        s.base_price_lkr, s.color_hex, s.accent_hex, s.sightline_note, s.gate_entry,
        s.angle_start, s.angle_end, s.radius_inner, s.radius_outer,
        s.elevation_base, s.elevation_top, s.rows_count, s.seats_per_row, s.bays_count
      );
      const sectionId = Number(secRes.lastInsertRowid);
      const isCorpBox = s.code === 'CORP-BOX';
      const seatsPerBay = Math.ceil(s.seats_per_row / s.bays_count);

      for (let r = 0; r < s.rows_count; r++) {
        const rowLabel = getRowLabel(r);
        const rowDelta = r < 2 ? 500 : 0;

        for (let seatNum = 1; seatNum <= s.seats_per_row; seatNum++) {
          const bayNum = Math.min(s.bays_count, Math.floor((seatNum - 1) / seatsPerBay) + 1);
          const bayLabel = isCorpBox ? `Box A${bayNum}` : `Block ${bayNum}`;
          const seatCode = `${s.code}-${rowLabel}${seatNum}`;
          const isAisle =
            seatNum === 1 ||
            seatNum === s.seats_per_row ||
            (seatNum - 1) % seatsPerBay === 0
              ? 1
              : 0;

          const seatRes = insertSeat.run(
            sectionId,
            bayNum,
            bayLabel,
            rowLabel,
            r,
            seatNum,
            seatCode,
            isAisle,
            rowDelta
          );

          allSeats.push({
            id: Number(seatRes.lastInsertRowid),
            basePrice: s.base_price_lkr + rowDelta,
          });
        }
      }
    }

    // 4. Pre-allocate realistic sold seats across the 35,000 capacity per match
    const insertBooking = db.prepare(`
      INSERT INTO bookings (booking_ref, user_id, match_id, subtotal_lkr, service_fee_lkr, total_lkr, status, qr_signature)
      VALUES (?, ?, ?, 0, 0, 0, 'CONFIRMED', ?)
    `);

    const insertBookingSeat = db.prepare(`
      INSERT INTO booking_seats (booking_id, match_id, seat_id, price_paid_lkr, ticket_code)
      VALUES (?, ?, ?, ?, ?)
    `);

    const insertPayment = db.prepare(`
      INSERT INTO payments (
        payment_intent_id, idempotency_key, booking_id, user_id, match_id, hold_token,
        amount_lkr, currency, gateway, payment_method, card_brand, card_last4,
        three_ds_status, status, hmac_signature, confirmed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'LKR', 'PREMADASA_PAY_3DS', 'CARD', 'VISA', '4242', 'VERIFIED', 'SUCCEEDED', ?, datetime('now'))
    `);

    for (let mIdx = 0; mIdx < matchIds.length; mIdx++) {
      const match = matchIds[mIdx];
      // e.g. SL vs IND has ~38% sold (~13,300 sold, ~21,700 available out of 35,000!)
      const occupancyTarget = mIdx === 0 ? 0.38 : mIdx === 3 ? 0.34 : 0.24;
      const bookingRef = `RPS-BOX-${match.code}`;
      const sig = crypto
        .createHmac('sha256', process.env.TICKET_SIGNING_SECRET || 'seed-secret')
        .update(bookingRef)
        .digest('hex');

      const boxBookingRes = insertBooking.run(bookingRef, systemUserId, match.id, sig);
      const boxBookingId = Number(boxBookingRes.lastInsertRowid);

      let seedCounter = (mIdx + 1) * 10007;
      for (let i = 0; i < allSeats.length; i++) {
        seedCounter += 1;
        if (seededRandom(seedCounter) < occupancyTarget) {
          const seat = allSeats[i];
          const price = Math.round(seat.basePrice * match.price_multiplier);
          const ticketCode = `BOX-${match.id}-${seat.id}`;
          insertBookingSeat.run(boxBookingId, match.id, seat.id, price, ticketCode);
        }
      }
    }

    // 5. Seed Demo User with 2 confirmed tickets in Grand Stand Top Level (Gate 2)
    const secondMatch = matchIds[1];
    const demoSeats = db
      .prepare(`
        SELECT s.id, s.seat_code, sec.base_price_lkr + s.price_delta_lkr AS price
        FROM seats s
        JOIN sections sec ON sec.id = s.section_id
        WHERE sec.code = 'GS-TOP'
          AND s.id NOT IN (SELECT seat_id FROM booking_seats WHERE match_id = ?)
        LIMIT 2
      `)
      .all(secondMatch.id);

    if (demoSeats.length === 2) {
      const demoRef = 'RPS-2026-35001';
      const subtotal = demoSeats.reduce(
        (acc, s) => acc + Math.round(s.price * secondMatch.price_multiplier),
        0
      );
      const fee = Math.round(subtotal * 0.05);
      const total = subtotal + fee;
      const sig = crypto
        .createHmac('sha256', process.env.TICKET_SIGNING_SECRET || 'seed-secret')
        .update(`${demoRef}:${demoUserId}:${secondMatch.id}`)
        .digest('hex');

      const bRes = db
        .prepare(`
          INSERT INTO bookings (booking_ref, user_id, match_id, subtotal_lkr, service_fee_lkr, total_lkr, status, qr_signature)
          VALUES (?, ?, ?, ?, ?, ?, 'CONFIRMED', ?)
        `)
        .run(demoRef, demoUserId, secondMatch.id, subtotal, fee, total, sig);
      const bId = Number(bRes.lastInsertRowid);

      for (const ds of demoSeats) {
        const ticketCode = `RPS-${secondMatch.home_code}-${ds.seat_code}`;
        insertBookingSeat.run(
          bId,
          secondMatch.id,
          ds.id,
          Math.round(ds.price * secondMatch.price_multiplier),
          ticketCode
        );
      }

      insertPayment.run(
        `pi_seed_${crypto.randomBytes(6).toString('hex')}`,
        `idem_seed_${crypto.randomBytes(6).toString('hex')}`,
        bId,
        demoUserId,
        secondMatch.id,
        'hold_seed_demo',
        total,
        sig
      );
    }
  });

  const stats = {
    matches: db.prepare('SELECT COUNT(*) AS c FROM matches').get().c,
    sections: db.prepare('SELECT COUNT(*) AS c FROM sections').get().c,
    totalCapacitySeats: db.prepare('SELECT COUNT(*) AS c FROM seats').get().c,
    preAllocatedSeats: db.prepare('SELECT COUNT(*) AS c FROM booking_seats').get().c,
    elapsedMs: Date.now() - t0,
  };
  console.log('Seed completed:', stats);
}

if (require.main === module) {
  const force = process.argv.includes('--reset');
  seedDatabase(force);
}

module.exports = { seedDatabase };
