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
 * Requires a valid JWT access token. Attaches sanitized user object to req.user.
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

    const user = db
      .prepare('SELECT id, uuid, full_name, email, phone, nic_or_passport, role, created_at FROM users WHERE id = ?')
      .get(payload.sub);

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
 * Optionally attaches req.user if a valid JWT is present (for endpoints that show user's own holds).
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
    const user = db
      .prepare('SELECT id, uuid, full_name, email, phone, nic_or_passport, role FROM users WHERE id = ?')
      .get(payload.sub);
    req.user = user || null;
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
    maxAge: 24 * 60 * 60 * 1000, // 24 hours
    path: '/',
  });
}

module.exports = {
  signAccessToken,
  requireAuth,
  optionalAuth,
  setAuthCookie,
};
