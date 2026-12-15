const express = require('express');
const crypto = require('crypto');
const { z } = require('zod');
const { db, runTransaction, purgeExpiredHolds } = require('../db/database');
const { requireAuth } = require('../middleware/auth');
const bookingsRouter = require('./bookings');

const router = express.Router();

const PAYMENT_HMAC_SECRET = process.env.PAYMENT_HMAC_SECRET || 'premadasa_pay_hmac_secret';
const TICKET_SIGNING_SECRET = process.env.TICKET_SIGNING_SECRET || 'seed-secret';

function isValidLuhn(cardNumber) {
  const digits = cardNumber.replace(/\D/g, '');
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let digit = parseInt(digits[i], 10);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

function detectCardBrand(cardNumber) {
  const digits = cardNumber.replace(/\D/g, '');
  if (/^4/.test(digits)) return 'VISA';
  if (/^5[1-5]/.test(digits) || /^2[2-7]/.test(digits)) return 'MASTERCARD';
  if (/^3[47]/.test(digits)) return 'AMEX';
  return 'LANKAPAY';
}

function isExpiryValid(expiry) {
  const match = expiry.match(/^(\d{2})\/(\d{2})$/);
  if (!match) return false;
  const month = parseInt(match[1], 10);
  const year = 2000 + parseInt(match[2], 10);
  if (month < 1 || month > 12) return false;
  const now = new Date();
  const expEnd = new Date(year, month, 0, 23, 59, 59);
  return expEnd >= now;
}

function signPaymentPayload(payload) {
  return crypto
    .createHmac('sha256', PAYMENT_HMAC_SECRET)
    .update(payload)
    .digest('hex');
}

function hashOtp(otp, salt) {
  return crypto
    .createHmac('sha256', PAYMENT_HMAC_SECRET)
    .update(`${salt}:${otp}`)
    .digest('hex');
}

function signIntentToken(payloadObj) {
  const encoded = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', PAYMENT_HMAC_SECRET)
    .update(encoded)
    .digest('base64url')
    .slice(0, 22);
  return `pi_${encoded}.${sig}`;
}

function verifyIntentToken(token) {
  if (!token || !token.startsWith('pi_')) return null;
  const body = token.slice(3);
  const dotIdx = body.lastIndexOf('.');
  if (dotIdx === -1) return null;
  const encoded = body.slice(0, dotIdx);
  const sig = body.slice(dotIdx + 1);
  const expected = crypto
    .createHmac('sha256', PAYMENT_HMAC_SECRET)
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

const createIntentSchema = z.object({
  holdToken: z.string().min(8),
  idempotencyKey: z.string().min(8).max(320),
  paymentMethod: z.enum(['CARD', 'LANKA_QR']),
  cardholderName: z.string().trim().min(2).max(80).optional(),
  cardNumber: z.string().optional(),
  expiry: z.string().optional(),
  cvv: z.string().optional(),
});

const confirmPaymentSchema = z.object({
  paymentIntentId: z.string().min(8),
  otpCode: z.string().trim().length(6, 'Enter the 6-digit 3D-Secure OTP code'),
});

// POST /api/payments/create-intent
router.post('/create-intent', requireAuth, (req, res) => {
  try {
    purgeExpiredHolds();

    const parsed = createIntentSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.errors[0]?.message || 'Invalid payment details.',
      });
    }

    const { holdToken, idempotencyKey, paymentMethod, cardholderName, cardNumber, expiry, cvv } = parsed.data;

    // Ensure hold rows exist on this serverless instance
    bookingsRouter.ensureHoldHydrated(holdToken, req.user);

    const existingIntent = db
      .prepare('SELECT * FROM payments WHERE idempotency_key = ? AND user_id = ?')
      .get(idempotencyKey, req.user.id);

    if (existingIntent) {
      return res.json({
        paymentIntentId: existingIntent.payment_intent_id,
        amountLkr: existingIntent.amount_lkr,
        currency: existingIntent.currency,
        gateway: existingIntent.gateway,
        paymentMethod: existingIntent.payment_method,
        cardBrand: existingIntent.card_brand,
        cardLast4: existingIntent.card_last4,
        status: existingIntent.status,
        requires3DS: existingIntent.status === 'REQUIRES_3DS',
      });
    }

    let cardBrand = null;
    let cardLast4 = null;

    if (paymentMethod === 'CARD') {
      if (!cardholderName || !cardNumber || !expiry || !cvv) {
        return res.status(400).json({ error: 'All card fields are required.' });
      }
      const digits = cardNumber.replace(/\D/g, '');
      if (!isValidLuhn(digits)) {
        return res.status(400).json({ error: 'Invalid card number (failed Luhn security check).' });
      }
      if (!isExpiryValid(expiry)) {
        return res.status(400).json({ error: 'Card has expired or expiry format is invalid (MM/YY).' });
      }
      if (!/^\d{3,4}$/.test(cvv)) {
        return res.status(400).json({ error: 'Invalid CVV security code.' });
      }

      cardBrand = detectCardBrand(digits);
      cardLast4 = digits.slice(-4);
    } else {
      cardBrand = 'LANKA_QR';
      cardLast4 = 'QR01';
    }

    const heldSeats = db
      .prepare(`
        SELECT sh.match_id, s.id AS seat_id, s.price_delta_lkr,
               sec.base_price_lkr, m.price_multiplier
        FROM seat_holds sh
        JOIN seats s ON s.id = sh.seat_id
        JOIN sections sec ON sec.id = s.section_id
        JOIN matches m ON m.id = sh.match_id
        WHERE sh.hold_token = ? AND sh.user_id = ? AND sh.expires_at > datetime('now')
      `)
      .all(holdToken, req.user.id);

    if (heldSeats.length === 0) {
      return res.status(410).json({
        error: 'Your seat reservation has expired. Please re-select your seats.',
        code: 'HOLD_EXPIRED',
      });
    }

    const matchId = heldSeats[0].match_id;
    const subtotalLkr = heldSeats.reduce(
      (sum, row) => sum + Math.round((row.base_price_lkr + row.price_delta_lkr) * row.price_multiplier),
      0
    );
    const serviceFeeLkr = Math.round(subtotalLkr * 0.05);
    const totalLkr = subtotalLkr + serviceFeeLkr;

    const intentNonce = crypto.randomBytes(6).toString('hex');
    const otpCode = String(crypto.randomInt(100000, 999999));
    const otpHash = hashOtp(otpCode, intentNonce);

    // Embed signed continuity metadata inside paymentIntentId so 3DS confirm works across any Vercel Lambda instance
    const paymentIntentId = signIntentToken({
      n: intentNonce,
      ht: holdToken,
      u: req.user.uuid,
      m: matchId,
      a: totalLkr,
      pm: paymentMethod,
      cb: cardBrand,
      c4: cardLast4,
      oh: otpHash,
      e: Date.now() + 15 * 60 * 1000,
    });

    const hmacSignature = signPaymentPayload(`${paymentIntentId}:${req.user.uuid}:${matchId}:${totalLkr}`);

    db.prepare(`
      INSERT INTO payments (
        payment_intent_id, idempotency_key, user_id, match_id, hold_token,
        amount_lkr, currency, gateway, payment_method, card_brand, card_last4,
        three_ds_status, otp_hash, status, hmac_signature
      ) VALUES (?, ?, ?, ?, ?, ?, 'LKR', 'PREMADASA_PAY_3DS', ?, ?, ?, 'CHALLENGE_REQUIRED', ?, 'REQUIRES_3DS', ?)
    `).run(
      paymentIntentId,
      idempotencyKey,
      req.user.id,
      matchId,
      holdToken,
      totalLkr,
      paymentMethod,
      cardBrand,
      cardLast4,
      otpHash,
      hmacSignature
    );

    return res.status(201).json({
      paymentIntentId,
      amountLkr: totalLkr,
      subtotalLkr,
      serviceFeeLkr,
      currency: 'LKR',
      gateway: 'PREMADASA_PAY_3DS',
      paymentMethod,
      cardBrand,
      cardLast4,
      status: 'REQUIRES_3DS',
      requires3DS: true,
      hmacPrefix: hmacSignature.slice(0, 12),
      sandboxOtpCode: process.env.DISABLE_SANDBOX_OTP === 'true' ? undefined : otpCode,
    });
  } catch (err) {
    console.error('Create payment intent error:', err);
    return res.status(500).json({ error: 'Unable to initialize secure payment.' });
  }
});

// POST /api/payments/confirm - Verify 3D-Secure OTP & atomically finalize SQL booking + signed QR tickets
router.post('/confirm', requireAuth, (req, res) => {
  try {
    const parsed = confirmPaymentSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.errors[0]?.message || 'Invalid verification code.',
      });
    }

    const { paymentIntentId, otpCode } = parsed.data;

    let payment = db
      .prepare('SELECT * FROM payments WHERE payment_intent_id = ? AND user_id = ?')
      .get(paymentIntentId, req.user.id);

    const decodedIntent = verifyIntentToken(paymentIntentId);

    // If running on Vercel serverless and confirm hit a different Lambda instance, hydrate payment & hold from verified signed token
    if (!payment && decodedIntent && decodedIntent.u === req.user.uuid && decodedIntent.e > Date.now()) {
      const hydratedHold = bookingsRouter.ensureHoldHydrated(decodedIntent.ht, req.user);
      if (hydratedHold) {
        const hmacSignature = signPaymentPayload(
          `${paymentIntentId}:${req.user.uuid}:${decodedIntent.m}:${decodedIntent.a}`
        );
        db.prepare(`
          INSERT OR IGNORE INTO payments (
            payment_intent_id, idempotency_key, user_id, match_id, hold_token,
            amount_lkr, currency, gateway, payment_method, card_brand, card_last4,
            three_ds_status, otp_hash, status, hmac_signature
          ) VALUES (?, ?, ?, ?, ?, ?, 'LKR', 'PREMADASA_PAY_3DS', ?, ?, ?, 'CHALLENGE_REQUIRED', ?, 'REQUIRES_3DS', ?)
        `).run(
          paymentIntentId,
          `idem_hyd_${decodedIntent.n}`,
          req.user.id,
          decodedIntent.m,
          decodedIntent.ht,
          decodedIntent.a,
          decodedIntent.pm,
          decodedIntent.cb,
          decodedIntent.c4,
          decodedIntent.oh,
          hmacSignature
        );
        payment = db
          .prepare('SELECT * FROM payments WHERE payment_intent_id = ? AND user_id = ?')
          .get(paymentIntentId, req.user.id);
      }
    }

    if (!payment) {
      return res.status(404).json({ error: 'Payment session not found or expired.' });
    }

    if (payment.status === 'SUCCEEDED' && payment.booking_id) {
      const existingBooking = db.prepare('SELECT booking_ref FROM bookings WHERE id = ?').get(payment.booking_id);
      return res.json({
        message: 'Payment already confirmed',
        bookingRef: existingBooking?.booking_ref,
        status: 'SUCCEEDED',
      });
    }

    // Verify HMAC integrity
    const expectedHmac = signPaymentPayload(
      `${payment.payment_intent_id}:${req.user.uuid}:${payment.match_id}:${payment.amount_lkr}`
    );
    if (payment.hmac_signature !== expectedHmac) {
      return res.status(403).json({ error: 'Payment integrity signature mismatch.' });
    }

    // Constant-time OTP verification
    const otpSalt = decodedIntent?.n || payment.payment_intent_id;
    const suppliedHash = hashOtp(otpCode, otpSalt);
    const matchesOtp = crypto.timingSafeEqual(
      Buffer.from(suppliedHash, 'hex'),
      Buffer.from(payment.otp_hash, 'hex')
    );

    if (!matchesOtp) {
      return res.status(401).json({
        error: 'Incorrect 3D-Secure OTP code. Please check the verification code and try again.',
        code: 'INVALID_OTP',
      });
    }

    // Ensure hold rows exist before final atomic SQL transaction
    bookingsRouter.ensureHoldHydrated(payment.hold_token, req.user);

    const confirmedOrder = runTransaction(() => {
      purgeExpiredHolds();

      const heldSeats = db
        .prepare(`
          SELECT sh.seat_id, s.seat_code, s.bay_label, s.row_label, s.seat_number, s.price_delta_lkr,
                 sec.code AS section_code, sec.display_number, sec.name AS section_name,
                 sec.stand_group, sec.base_price_lkr, sec.gate_entry,
                 m.code AS match_code, m.title AS match_title, m.subtitle AS match_subtitle,
                 m.home_code, m.away_code, m.match_date, m.start_time, m.gates_open, m.price_multiplier
          FROM seat_holds sh
          JOIN seats s ON s.id = sh.seat_id
          JOIN sections sec ON sec.id = s.section_id
          JOIN matches m ON m.id = sh.match_id
          WHERE sh.hold_token = ? AND sh.user_id = ? AND sh.expires_at > datetime('now')
        `)
        .all(payment.hold_token, req.user.id);

      if (heldSeats.length === 0) {
        db.prepare(`UPDATE payments SET status = 'FAILED', failure_reason = 'HOLD_EXPIRED' WHERE id = ?`).run(payment.id);
        const err = new Error('Seat reservation expired before payment confirmation.');
        err.statusCode = 410;
        throw err;
      }

      const subtotalLkr = heldSeats.reduce(
        (sum, row) => sum + Math.round((row.base_price_lkr + row.price_delta_lkr) * row.price_multiplier),
        0
      );
      const serviceFeeLkr = Math.round(subtotalLkr * 0.05);
      const totalLkr = subtotalLkr + serviceFeeLkr;

      const bookingRef = `RPS-${new Date().getFullYear()}-${crypto.randomInt(10000, 99999)}`;
      const qrSignature = crypto
        .createHmac('sha256', TICKET_SIGNING_SECRET)
        .update(`${bookingRef}:${req.user.id}:${payment.match_id}`)
        .digest('hex');

      const bookingRes = db
        .prepare(`
          INSERT INTO bookings (booking_ref, user_id, match_id, subtotal_lkr, service_fee_lkr, total_lkr, status, qr_signature)
          VALUES (?, ?, ?, ?, ?, ?, 'CONFIRMED', ?)
        `)
        .run(bookingRef, req.user.id, payment.match_id, subtotalLkr, serviceFeeLkr, totalLkr, qrSignature);

      const bookingId = Number(bookingRes.lastInsertRowid);

      const insertSeat = db.prepare(`
        INSERT INTO booking_seats (booking_id, match_id, seat_id, price_paid_lkr, ticket_code)
        VALUES (?, ?, ?, ?, ?)
      `);

      const issuedTickets = heldSeats.map((s) => {
        const pricePaid = Math.round((s.base_price_lkr + s.price_delta_lkr) * s.price_multiplier);
        const ticketCode = `RPS-${s.home_code}-${s.seat_code}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
        insertSeat.run(bookingId, payment.match_id, s.seat_id, pricePaid, ticketCode);
        return {
          ticketCode,
          pricePaidLkr: pricePaid,
          seatCode: s.seat_code,
          bayLabel: s.bay_label,
          rowLabel: s.row_label,
          seatNumber: s.seat_number,
          sectionCode: s.section_code,
          displayNumber: s.display_number,
          sectionName: s.section_name,
          standGroup: s.stand_group,
          gateEntry: s.gate_entry,
        };
      });

      db.prepare('DELETE FROM seat_holds WHERE hold_token = ?').run(payment.hold_token);

      db.prepare(`
        UPDATE payments
        SET booking_id = ?, three_ds_status = 'VERIFIED', status = 'SUCCEEDED', confirmed_at = datetime('now')
        WHERE id = ?
      `).run(bookingId, payment.id);

      const m = heldSeats[0];
      return {
        bookingRef,
        qrSignature,
        status: 'CONFIRMED',
        subtotalLkr,
        serviceFeeLkr,
        totalLkr,
        payment: {
          paymentIntentId: payment.payment_intent_id,
          gateway: payment.gateway,
          method: payment.payment_method,
          cardBrand: payment.card_brand,
          cardLast4: payment.card_last4,
        },
        match: {
          id: payment.match_id,
          code: m.match_code,
          title: m.match_title,
          subtitle: m.match_subtitle,
          homeCode: m.home_code,
          awayCode: m.away_code,
          matchDate: m.match_date,
          startTime: m.start_time,
          gatesOpen: m.gates_open,
        },
        tickets: issuedTickets,
      };
    });

    return res.status(200).json({
      message: 'Payment verified and e-tickets issued!',
      booking: confirmedOrder,
    });
  } catch (err) {
    const status = err.statusCode || 500;
    if (status === 500) console.error('Confirm payment error:', err);
    return res.status(status).json({ error: err.message || 'Payment confirmation failed.' });
  }
});

module.exports = router;
