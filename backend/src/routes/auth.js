const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const { db } = require('../db/database');
const { signAccessToken, requireAuth, setAuthCookie } = require('../middleware/auth');

const router = express.Router();

const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(80),
  email: z.string().trim().email('Please provide a valid email address').toLowerCase(),
  phone: z.string().trim().min(7, 'Please enter a valid phone number').max(25).optional().or(z.literal('')),
  nicOrPassport: z.string().trim().min(5, 'NIC/Passport must be at least 5 characters').max(30).optional().or(z.literal('')),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(72)
    .regex(/[A-Za-z]/, 'Password must contain at least one letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
});

const loginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

const profileSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  phone: z.string().trim().max(25).optional().or(z.literal('')),
  nicOrPassport: z.string().trim().max(30).optional().or(z.literal('')),
});

function formatUser(row) {
  return {
    id: row.id,
    uuid: row.uuid,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone || '',
    nicOrPassport: row.nic_or_passport || '',
    role: row.role,
    createdAt: row.created_at,
  };
}

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.errors[0]?.message || 'Invalid registration data',
        details: parsed.error.flatten().fieldErrors,
      });
    }

    const { fullName, email, phone, nicOrPassport, password } = parsed.data;

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      return res.status(409).json({
        error: 'An account with this email already exists. Please sign in instead.',
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const uuid = crypto.randomUUID();

    const insertRes = db
      .prepare(`
        INSERT INTO users (uuid, full_name, email, phone, nic_or_passport, password_hash, role)
        VALUES (?, ?, ?, ?, ?, ?, 'USER')
      `)
      .run(uuid, fullName, email, phone || null, nicOrPassport || null, passwordHash);

    const user = db
      .prepare('SELECT id, uuid, full_name, email, phone, nic_or_passport, role, created_at FROM users WHERE id = ?')
      .get(Number(insertRes.lastInsertRowid));

    const token = signAccessToken(user);
    setAuthCookie(res, token);

    return res.status(201).json({
      message: 'Account created successfully',
      token,
      user: formatUser(user),
    });
  } catch (err) {
    console.error('Register error:', err);
    return res.status(500).json({ error: 'Unable to create account right now.' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Please provide a valid email and password.' });
    }

    const { email, password } = parsed.data;
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);

    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = signAccessToken(user);
    setAuthCookie(res, token);

    return res.json({
      message: 'Signed in successfully',
      token,
      user: formatUser(user),
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Unable to sign in right now.' });
  }
});

// POST /api/auth/logout
router.post('/logout', (req, res) => {
  res.clearCookie('premadasa_token', { path: '/' });
  return res.json({ message: 'Signed out successfully' });
});

// GET /api/auth/me
router.get('/me', requireAuth, (req, res) => {
  return res.json({ user: formatUser(req.user) });
});

// PUT /api/auth/profile
router.put('/profile', requireAuth, (req, res) => {
  try {
    const parsed = profileSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.errors[0]?.message || 'Invalid profile data',
      });
    }

    const { fullName, phone, nicOrPassport } = parsed.data;
    db.prepare(`
      UPDATE users
      SET full_name = ?, phone = ?, nic_or_passport = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(fullName, phone || null, nicOrPassport || null, req.user.id);

    const updated = db
      .prepare('SELECT id, uuid, full_name, email, phone, nic_or_passport, role, created_at FROM users WHERE id = ?')
      .get(req.user.id);

    const token = signAccessToken(updated);
    setAuthCookie(res, token);

    return res.json({
      message: 'Profile updated successfully',
      token,
      user: formatUser(updated),
    });
  } catch (err) {
    console.error('Profile update error:', err);
    return res.status(500).json({ error: 'Failed to update profile.' });
  }
});

module.exports = router;
