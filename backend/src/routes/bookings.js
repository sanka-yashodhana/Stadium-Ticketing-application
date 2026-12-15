const express = require('express');
const crypto = require('crypto');
const { z } = require('zod');
const { db, runTransaction, purgeExpiredHolds } = require('../db/database');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

const HOLD_SIGNING_SECRET =
  process.env.PAYMENT_HMAC_SECRET || process.env.JWT_SECRET || 'premadasa_hold_hmac_secret';

/**
 * Create a cryptographically signed hold token so serverless instances can verify & hydrate
 * active holds seamlessly even if subsequent checkout steps hit a different Lambda instance.
 */
function signHoldToken(payloadObj) {
  const encoded = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', HOLD_SIGNING_SECRET)
    .update(encoded)
    .digest('base64url')
    .slice(0, 22);
  return `hold_${encoded}.${sig}`;
}

function verifyHoldToken(token) {
  if (!token || !token.startsWith('hold_')) return null;
  const body = token.slice(5);
  const dotIdx = body.lastIndexOf('.');
  if (dotIdx === -1) return null;
  const encoded = body.slice(0, dotIdx);
  const sig = body.slice(dotIdx + 1);
  const expected = crypto
    .createHmac('sha256', HOLD_SIGNING_SECRET)
    .update(encoded)
    .digest('base64url')
    .slice(0, 22);
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    return JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

/**
 * Ensures a valid signed holdToken has its seat_holds rows present in the current SQLite instance.
 * Essential for Vercel serverless deployments where /tmp SQLite is per-instance.
 */
function ensureHoldHydrated(holdToken, user) {
  purgeExpiredHolds();

  const existingCount = db
    .prepare(
      `SELECT COUNT(*) AS c FROM seat_holds WHERE hold_token = ? AND user_id = ? AND expires_at > datetime('now')`
    )
    .get(holdToken, user.id).c;

  if (existingCount > 0) return true;

  const decoded = verifyHoldToken(holdToken);
  if (!decoded) return false;
  if (decoded.u !== user.uuid) return false;
  if (!decoded.e || decoded.e <= Date.now()) return false;
  if (!Array.isArray(decoded.s) || decoded.s.length === 0) return false;

  const expiresAtSql = new Date(decoded.e).toISOString().replace('T', ' ').slice(0, 19);

  return runTransaction(() => {
    const placeholders = decoded.s.map(() => '?').join(',');
    const sold = db
      .prepare(`SELECT seat_id FROM booking_seats WHERE match_id = ? AND seat_id IN (${placeholders})`)
      .all(decoded.m, ...decoded.s);
    if (sold.length > 0) return false;

    db.prepare('DELETE FROM seat_holds WHERE match_id = ? AND user_id = ?').run(decoded.m, user.id);

    const insertHold = db.prepare(`
      INSERT OR REPLACE INTO seat_holds (hold_token, match_id, seat_id, user_id, expires_at)
      VALUES (?, ?, ?, ?, ?)
    `);
    for (const seatId of decoded.s) {
      insertHold.run(holdToken, decoded.m, seatId, user.id, expiresAtSql);
    }
    return true;
  });
}

const holdSchema = z.object({
  matchId: z.number().int().positive(),
  seatIds: z.array(z.number().int().positive()).min(1, 'Select at least 1 seat').max(8, 'Maximum 8 seats per booking'),
});

// POST /api/bookings/hold - Atomically reserve selected seats for 10 minutes
router.post('/hold', requireAuth, (req, res) => {
  try {
    const parsed = holdSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.errors[0]?.message || 'Invalid seat selection',
      });
    }

    const { matchId, seatIds } = parsed.data;
    const uniqueSeatIds = [...new Set(seatIds)];

    const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId);
    if (!match) {
      return res.status(404).json({ error: 'Match not found.' });
    }

    const expiresAtMs = Date.now() + 10 * 60 * 1000;
    const expiresAtDate = new Date(expiresAtMs);
    const expiresAtSql = expiresAtDate.toISOString().replace('T', ' ').slice(0, 19);

    const holdToken = signHoldToken({
      m: matchId,
      s: uniqueSeatIds,
      u: req.user.uuid,
      e: expiresAtMs,
      n: crypto.randomBytes(4).toString('hex'),
    });

    const result = runTransaction(() => {
      purgeExpiredHolds();

      db.prepare('DELETE FROM seat_holds WHERE match_id = ? AND user_id = ?').run(matchId, req.user.id);

      const placeholders = uniqueSeatIds.map(() => '?').join(',');

      const seats = db
        .prepare(`
          SELECT s.id, s.seat_code, s.bay_label, s.row_label, s.seat_number, s.price_delta_lkr,
                 sec.code AS section_code, sec.display_number, sec.name AS section_name,
                 sec.base_price_lkr, sec.gate_entry
          FROM seats s
          JOIN sections sec ON sec.id = s.section_id
          WHERE s.id IN (${placeholders})
        `)
        .all(...uniqueSeatIds);

      if (seats.length !== uniqueSeatIds.length) {
        const err = new Error('One or more selected seats do not exist.');
        err.statusCode = 404;
        throw err;
      }

      const alreadyBooked = db
        .prepare(`
          SELECT s.seat_code FROM booking_seats bs
          JOIN seats s ON s.id = bs.seat_id
          WHERE bs.match_id = ? AND bs.seat_id IN (${placeholders})
        `)
        .all(matchId, ...uniqueSeatIds);

      if (alreadyBooked.length > 0) {
        const err = new Error(`Seat(s) already sold: ${alreadyBooked.map((b) => b.seat_code).join(', ')}`);
        err.statusCode = 409;
        throw err;
      }

      const heldByOther = db
        .prepare(`
          SELECT s.seat_code FROM seat_holds sh
          JOIN seats s ON s.id = sh.seat_id
          WHERE sh.match_id = ? AND sh.seat_id IN (${placeholders}) AND sh.user_id != ?
        `)
        .all(matchId, ...uniqueSeatIds, req.user.id);

      if (heldByOther.length > 0) {
        const err = new Error(`Seat(s) currently reserved by another fan: ${heldByOther.map((h) => h.seat_code).join(', ')}`);
        err.statusCode = 409;
        throw err;
      }

      const insertHold = db.prepare(`
        INSERT INTO seat_holds (hold_token, match_id, seat_id, user_id, expires_at)
        VALUES (?, ?, ?, ?, ?)
      `);

      let subtotalLkr = 0;
      const lockedSeats = seats.map((s) => {
        insertHold.run(holdToken, matchId, s.id, req.user.id, expiresAtSql);
        const priceLkr = Math.round((s.base_price_lkr + s.price_delta_lkr) * match.price_multiplier);
        subtotalLkr += priceLkr;
        return {
          id: s.id,
          seatCode: s.seat_code,
          bayLabel: s.bay_label,
          sectionCode: s.section_code,
          displayNumber: s.display_number,
          sectionName: s.section_name,
          rowLabel: s.row_label,
          seatNumber: s.seat_number,
          gateEntry: s.gate_entry,
          priceLkr,
        };
      });

      const serviceFeeLkr = Math.round(subtotalLkr * 0.05);
      const totalLkr = subtotalLkr + serviceFeeLkr;

      return {
        holdToken,
        expiresAt: expiresAtDate.toISOString(),
        matchId,
        seats: lockedSeats,
        subtotalLkr,
        serviceFeeLkr,
        totalLkr,
      };
    });

    return res.status(201).json(result);
  } catch (err) {
    const status = err.statusCode || 500;
    if (status === 500) console.error('Hold error:', err);
    return res.status(status).json({ error: err.message || 'Could not hold selected seats.' });
  }
});

// DELETE /api/bookings/hold/:holdToken - Release a seat hold
router.delete('/hold/:holdToken', requireAuth, (req, res) => {
  try {
    const { holdToken } = req.params;
    db.prepare('DELETE FROM seat_holds WHERE hold_token = ? AND user_id = ?').run(holdToken, req.user.id);
    return res.json({ message: 'Seat hold released.' });
  } catch (err) {
    console.error('Release hold error:', err);
    return res.status(500).json({ error: 'Failed to release seat hold.' });
  }
});

// GET /api/bookings/my - List authenticated user's bookings & e-tickets
router.get('/my', requireAuth, (req, res) => {
  try {
    const bookings = db
      .prepare(`
        SELECT
          b.*,
          m.code AS match_code,
          m.title AS match_title,
          m.subtitle AS match_subtitle,
          m.home_code,
          m.away_code,
          m.match_date,
          m.start_time,
          m.gates_open,
          p.payment_intent_id,
          p.payment_method,
          p.card_brand,
          p.card_last4,
          p.gateway
        FROM bookings b
        JOIN matches m ON m.id = b.match_id
        LEFT JOIN payments p ON p.booking_id = b.id
        WHERE b.user_id = ?
        ORDER BY b.created_at DESC
      `)
      .all(req.user.id);

    const seatsStmt = db.prepare(`
      SELECT
        bs.ticket_code,
        bs.price_paid_lkr,
        s.seat_code,
        s.bay_label,
        s.row_label,
        s.seat_number,
        sec.code AS section_code,
        sec.display_number,
        sec.name AS section_name,
        sec.stand_group,
        sec.gate_entry
      FROM booking_seats bs
      JOIN seats s ON s.id = bs.seat_id
      JOIN sections sec ON sec.id = s.section_id
      WHERE bs.booking_id = ?
      ORDER BY s.row_index ASC, s.seat_number ASC
    `);

    const formatted = bookings.map((b) => ({
      id: b.id,
      bookingRef: b.booking_ref,
      status: b.status,
      subtotalLkr: b.subtotal_lkr,
      serviceFeeLkr: b.service_fee_lkr,
      totalLkr: b.total_lkr,
      qrSignature: b.qr_signature,
      createdAt: b.created_at,
      match: {
        id: b.match_id,
        code: b.match_code,
        title: b.match_title,
        subtitle: b.match_subtitle,
        homeCode: b.home_code,
        awayCode: b.away_code,
        matchDate: b.match_date,
        startTime: b.start_time,
        gatesOpen: b.gates_open,
      },
      payment: {
        paymentIntentId: b.payment_intent_id,
        method: b.payment_method,
        cardBrand: b.card_brand,
        cardLast4: b.card_last4,
        gateway: b.gateway,
      },
      tickets: seatsStmt.all(b.id).map((t) => ({
        ticketCode: t.ticket_code,
        pricePaidLkr: t.price_paid_lkr,
        seatCode: t.seat_code,
        bayLabel: t.bay_label,
        rowLabel: t.row_label,
        seatNumber: t.seat_number,
        sectionCode: t.section_code,
        displayNumber: t.display_number,
        sectionName: t.section_name,
        standGroup: t.stand_group,
        gateEntry: t.gate_entry,
      })),
    }));

    return res.json({ bookings: formatted });
  } catch (err) {
    console.error('Get bookings error:', err);
    return res.status(500).json({ error: 'Failed to load your bookings.' });
  }
});

// GET /api/bookings/verify/:bookingRef - Cryptographically verify a booking/QR ticket
router.get('/verify/:bookingRef', (req, res) => {
  try {
    const { bookingRef } = req.params;
    const booking = db
      .prepare(`
        SELECT b.*, m.title AS match_title, m.match_date, m.start_time, u.full_name
        FROM bookings b
        JOIN matches m ON m.id = b.match_id
        JOIN users u ON u.id = b.user_id
        WHERE b.booking_ref = ?
      `)
      .get(bookingRef);

    if (!booking) {
      return res.status(404).json({ valid: false, error: 'Booking reference not found.' });
    }

    const expectedSig = crypto
      .createHmac('sha256', process.env.TICKET_SIGNING_SECRET || 'seed-secret')
      .update(`${booking.booking_ref}:${booking.user_id}:${booking.match_id}`)
      .digest('hex');

    const seats = db
      .prepare(`
        SELECT bs.ticket_code, s.seat_code, sec.name AS section_name, sec.gate_entry
        FROM booking_seats bs
        JOIN seats s ON s.id = bs.seat_id
        JOIN sections sec ON sec.id = s.section_id
        WHERE bs.booking_id = ?
      `)
      .all(booking.id);

    return res.json({
      valid: booking.status === 'CONFIRMED' && booking.qr_signature === expectedSig,
      bookingRef: booking.booking_ref,
      holderName: booking.full_name,
      matchTitle: booking.match_title,
      matchDate: booking.match_date,
      startTime: booking.start_time,
      status: booking.status,
      seats,
    });
  } catch (err) {
    console.error('Verify ticket error:', err);
    return res.status(500).json({ error: 'Verification failed.' });
  }
});

router.ensureHoldHydrated = ensureHoldHydrated;
module.exports = router;
