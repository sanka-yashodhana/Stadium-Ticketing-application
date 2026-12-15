const express = require('express');
const { db, purgeExpiredHolds } = require('../db/database');
const { optionalAuth } = require('../middleware/auth');

const router = express.Router();

// GET /api/matches - List all upcoming matches with 35,000-seat live capacity summary
router.get('/', (req, res) => {
  try {
    purgeExpiredHolds();

    const matches = db
      .prepare(`
        SELECT
          m.*,
          (SELECT COUNT(*) FROM seats) AS total_seats,
          (SELECT COUNT(*) FROM booking_seats bs WHERE bs.match_id = m.id) AS booked_seats,
          (SELECT COUNT(*) FROM seat_holds sh WHERE sh.match_id = m.id AND sh.expires_at > datetime('now')) AS held_seats
        FROM matches m
        ORDER BY m.match_date ASC
      `)
      .all();

    const formatted = matches.map((m) => ({
      id: m.id,
      code: m.code,
      title: m.title,
      subtitle: m.subtitle,
      homeTeam: m.home_team,
      homeCode: m.home_code,
      awayTeam: m.away_team,
      awayCode: m.away_code,
      format: m.format,
      matchDate: m.match_date,
      startTime: m.start_time,
      gatesOpen: m.gates_open,
      lightingMode: m.lighting_mode,
      status: m.status,
      priceMultiplier: m.price_multiplier,
      totalSeats: m.total_seats,
      bookedSeats: m.booked_seats,
      availableSeats: Math.max(0, m.total_seats - m.booked_seats - m.held_seats),
    }));

    return res.json({ matches: formatted });
  } catch (err) {
    console.error('Error fetching matches:', err);
    return res.status(500).json({ error: 'Failed to load matches.' });
  }
});

// GET /api/matches/:id/sections - Get all 15 official R. Premadasa sections (35,000 total capacity)
router.get('/:id/sections', (req, res) => {
  try {
    purgeExpiredHolds();

    const matchId = Number(req.params.id);
    const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId);
    if (!match) {
      return res.status(404).json({ error: 'Match not found.' });
    }

    const rows = db
      .prepare(`
        SELECT
          sec.*,
          COUNT(s.id) AS total_seats,
          SUM(CASE WHEN bs.id IS NOT NULL THEN 1 ELSE 0 END) AS booked_seats,
          SUM(CASE WHEN sh.id IS NOT NULL AND sh.expires_at > datetime('now') AND bs.id IS NULL THEN 1 ELSE 0 END) AS held_seats
        FROM sections sec
        JOIN seats s ON s.section_id = sec.id
        LEFT JOIN booking_seats bs ON bs.seat_id = s.id AND bs.match_id = ?
        LEFT JOIN seat_holds sh ON sh.seat_id = s.id AND sh.match_id = ?
        GROUP BY sec.id
        ORDER BY sec.id ASC
      `)
      .all(matchId, matchId);

    const sections = rows.map((r) => {
      const priceLkr = Math.round(r.base_price_lkr * match.price_multiplier);
      const availableSeats = Math.max(0, r.total_seats - r.booked_seats - r.held_seats);
      return {
        id: r.id,
        code: r.code,
        displayNumber: r.display_number,
        name: r.name,
        standGroup: r.stand_group,
        tier: r.tier,
        isAc: Boolean(r.is_ac),
        roofCovered: Boolean(r.roof_covered),
        priceLkr,
        colorHex: r.color_hex,
        accentHex: r.accent_hex,
        sightlineNote: r.sightline_note,
        gateEntry: r.gate_entry,
        baysCount: r.bays_count,
        geometry: {
          angleStart: r.angle_start,
          angleEnd: r.angle_end,
          radiusInner: r.radius_inner,
          radiusOuter: r.radius_outer,
          elevationBase: r.elevation_base,
          elevationTop: r.elevation_top,
          rowsCount: r.rows_count,
          seatsPerRow: r.seats_per_row,
        },
        totalSeats: r.total_seats,
        bookedSeats: r.booked_seats,
        heldSeats: r.held_seats,
        availableSeats,
      };
    });

    return res.json({
      match: {
        id: match.id,
        code: match.code,
        title: match.title,
        subtitle: match.subtitle,
        homeCode: match.home_code,
        awayCode: match.away_code,
        matchDate: match.match_date,
        startTime: match.start_time,
        lightingMode: match.lighting_mode,
        priceMultiplier: match.price_multiplier,
      },
      sections,
    });
  } catch (err) {
    console.error('Error fetching sections:', err);
    return res.status(500).json({ error: 'Failed to load stadium sections.' });
  }
});

// GET /api/matches/:id/sections/:sectionCode/seats - Get all individual 3D seats for a section (with block/box metadata)
router.get('/:id/sections/:sectionCode/seats', optionalAuth, (req, res) => {
  try {
    purgeExpiredHolds();

    const matchId = Number(req.params.id);
    const { sectionCode } = req.params;

    const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId);
    if (!match) {
      return res.status(404).json({ error: 'Match not found.' });
    }

    const section = db.prepare('SELECT * FROM sections WHERE code = ?').get(sectionCode);
    if (!section) {
      return res.status(404).json({ error: 'Stadium section not found.' });
    }

    const rows = db
      .prepare(`
        SELECT
          s.id,
          s.bay_number,
          s.bay_label,
          s.row_label,
          s.row_index,
          s.seat_number,
          s.seat_code,
          s.is_aisle,
          s.price_delta_lkr,
          bs.id AS booking_seat_id,
          sh.id AS hold_id,
          sh.user_id AS hold_user_id
        FROM seats s
        LEFT JOIN booking_seats bs ON bs.seat_id = s.id AND bs.match_id = ?
        LEFT JOIN seat_holds sh ON sh.seat_id = s.id AND sh.match_id = ? AND sh.expires_at > datetime('now')
        WHERE s.section_id = ?
        ORDER BY s.row_index ASC, s.seat_number ASC
      `)
      .all(matchId, matchId, section.id);

    const currentUserId = req.user ? req.user.id : null;

    const seats = rows.map((r) => {
      let status = 'AVAILABLE';
      if (r.booking_seat_id) {
        status = 'SOLD';
      } else if (r.hold_id) {
        status = currentUserId && r.hold_user_id === currentUserId ? 'HELD_BY_ME' : 'HELD';
      }

      const priceLkr = Math.round((section.base_price_lkr + r.price_delta_lkr) * match.price_multiplier);

      return {
        id: r.id,
        sectionCode: section.code,
        sectionName: section.name,
        displayNumber: section.display_number,
        bayNumber: r.bay_number,
        bayLabel: r.bay_label,
        rowLabel: r.row_label,
        rowIndex: r.row_index,
        seatNumber: r.seat_number,
        seatCode: r.seat_code,
        isAisle: Boolean(r.is_aisle),
        priceLkr,
        status,
      };
    });

    return res.json({
      section: {
        id: section.id,
        code: section.code,
        displayNumber: section.display_number,
        name: section.name,
        standGroup: section.stand_group,
        tier: section.tier,
        isAc: Boolean(section.is_ac),
        baysCount: section.bays_count,
        gateEntry: section.gate_entry,
        sightlineNote: section.sightline_note,
        rowsCount: section.rows_count,
        seatsPerRow: section.seats_per_row,
      },
      seats,
    });
  } catch (err) {
    console.error('Error fetching seats:', err);
    return res.status(500).json({ error: 'Failed to load seats.' });
  }
});

module.exports = router;
