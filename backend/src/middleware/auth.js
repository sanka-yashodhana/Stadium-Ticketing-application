const jwt = require('jsonwebtoken');
const { db } = require('../db/database');

const JWT_SECRET = process.env.JWT_SECRET || 'premadasa_dev_jwt_secret_change_in_prod';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '24h';

function signAccessToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      uuid: user.uuid,
      email: user.email,
      fullName: user.full_name,
      phone: user.phone || '',
      nicOrPassport: user.nic_or_passport || '',
      role: user.role,
    },
    JWT_SECRET,
    {
      expiresIn: JWT_EXPIRES_IN,
      issuer: 'premadasa-stadium-api',
      audience: 'premadasa-ticketing-web',
    }
  );
}

function extractToken(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  if (req.cookies && req.cookies.premadasa_token) {
    return req.cookies.premadasa_token;
  }
  return null;
}

/**
 * Resolves a verified JWT payload to a SQL user row.
 * Looks up by uuid/email first (stable across serverless cold starts), and on Vercel ephemeral
 * SQLite (/tmp) automatically hydrates the cryptographically verified JWT user into SQL.
 */
function resolveOrHydrateUser(payload) {
  let user = null;

  if (payload.uuid) {
    user = db
      .prepare('SELECT id, uuid, full_name, email, phone, nic_or_passport, role, created_at FROM users WHERE uuid = ?')
      .get(payload.uuid);
  }

  if (!user && payload.email) {
    user = db
      .prepare('SELECT id, uuid, full_name, email, phone, nic_or_passport, role, created_at FROM users WHERE email = ?')
      .get(payload.email);
  }

  if (!user && payload.sub) {
    user = db
      .prepare('SELECT id, uuid, full_name, email, phone, nic_or_passport, role, created_at FROM users WHERE id = ?')
      .get(payload.sub);
  }

  // On Vercel serverless instances with per-instance /tmp SQLite, hydrate the verified JWT account cleanly
  if (!user && process.env.VERCEL && payload.uuid && payload.email) {
    db.prepare(`
      INSERT OR IGNORE INTO users (uuid, full_name, email, phone, nic_or_passport, password_hash, role)
      VALUES (?, ?, ?, ?, ?, '__JWT_VERIFIED_SERVERLESS__', ?)
    `).run(
      payload.uuid,
      payload.fullName || payload.email.split('@')[0],
      payload.email,
      payload.phone || null,
      payload.nicOrPassport || null,
      payload.role === 'ADMIN' ? 'ADMIN' : 'USER'
    );

    user = db
      .prepare('SELECT id, uuid, full_name, email, phone, nic_or_passport, role, created_at FROM users WHERE uuid = ? OR email = ?')
      .get(payload.uuid, payload.email);
  }

  return user;
}

/**
 * Requires a valid JWT access token. Attaches sanitized SQL user row to req.user.
 */
function requireAuth(req, res, next) {
  const token = extractToken(req);
  if (!token) {
    return res.status(401).json({
      error: 'Authentication required. Please sign in to continue.',
      code: 'AUTH_REQUIRED',
    });
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET, {
      issuer: 'premadasa-stadium-api',
      audience: 'premadasa-ticketing-web',
    });

    const user = resolveOrHydrateUser(payload);

    if (!user) {
      return res.status(401).json({
        error: 'Account no longer exists.',
        code: 'USER_NOT_FOUND',
      });
    }

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({
      error: 'Session expired or invalid token. Please sign in again.',
      code: 'INVALID_TOKEN',
    });
  }
}

/**
 * Optionally attaches req.user if a valid JWT is present.
 */
function optionalAuth(req, res, next) {
  const token = extractToken(req);
  if (!token) {
    req.user = null;
    return next();
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET, {
      issuer: 'premadasa-stadium-api',
      audience: 'premadasa-ticketing-web',
    });
    req.user = resolveOrHydrateUser(payload) || null;
  } catch (_) {
    req.user = null;
  }
  next();
}

function setAuthCookie(res, token) {
  res.cookie('premadasa_token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 24 * 60 * 60 * 1000,
    path: '/',
  });
}

module.exports = {
  signAccessToken,
  requireAuth,
  optionalAuth,
  setAuthCookie,
};
