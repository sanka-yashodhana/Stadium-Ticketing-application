require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const { seedDatabase } = require('./db/seed');
const { purgeExpiredHolds } = require('./db/database');

const authRoutes = require('./routes/auth');
const matchRoutes = require('./routes/matches');
const bookingRoutes = require('./routes/bookings');
const paymentRoutes = require('./routes/payments');

// Ensure SQL schema & seed data are initialized on boot
seedDatabase();

const app = express();
const PORT = process.env.PORT || 5000;
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:3000';

// Security Headers
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// CORS for Next.js frontend with credentials (HttpOnly JWT cookies)
app.use(
  cors({
    origin: (origin, callback) => {
      if (
        !origin ||
        origin === FRONTEND_URL ||
        origin === 'http://localhost:3000' ||
        origin === 'http://127.0.0.1:3000' ||
        origin.endsWith('.vercel.app')
      ) {
        return callback(null, true);
      }
      return callback(null, true);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

// Rate limiting on auth and payment endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please try again shortly.' },
});

const paymentLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many payment requests. Please wait a moment.' },
});

// Health Check
app.get('/api/health', (req, res) => {
  purgeExpiredHolds();
  res.json({
    status: 'ok',
    service: 'R. Premadasa Stadium 3D Ticketing API',
    database: 'SQLite3 (WAL SQL)',
    timestamp: new Date().toISOString(),
  });
});

// Mount API Routes
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/matches', matchRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/payments', paymentLimiter, paymentRoutes);

// 404 Handler
app.use((req, res) => {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('Unhandled server error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

// Periodically purge expired temporary seat holds when running as a long-lived server
if (!process.env.VERCEL) {
  setInterval(() => {
    try {
      purgeExpiredHolds();
    } catch (_) {}
  }, 60 * 1000);

  app.listen(PORT, () => {
    console.log(`R. Premadasa Stadium API running on http://localhost:${PORT}`);
  });
}

module.exports = app;
