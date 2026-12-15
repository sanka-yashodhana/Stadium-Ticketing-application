const fs = require('fs');
const os = require('os');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const dbPath = process.env.DB_PATH_OVERRIDE
  ? process.env.DB_PATH_OVERRIDE
  : process.env.VERCEL
  ? path.join(os.tmpdir(), 'premadasa.sqlite')
  : path.resolve(__dirname, '../../', process.env.DB_PATH || './data/premadasa.sqlite');
const dbDir = path.dirname(dbPath);

if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const db = new DatabaseSync(dbPath);

// Enable SQLite reliability and integrity pragmas
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA busy_timeout = 5000;');

function initSchema() {
  const schemaPath = path.join(__dirname, 'schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  db.exec(schemaSql);
}

/**
 * Helper to execute an atomic SQL transaction.
 */
function runTransaction(fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch (_) {
      // Ignore rollback error if transaction already closed
    }
    throw err;
  }
}

/**
 * Clean up expired temporary seat holds.
 */
function purgeExpiredHolds() {
  db.prepare(`DELETE FROM seat_holds WHERE expires_at <= datetime('now')`).run();
}

module.exports = {
  db,
  dbPath,
  initSchema,
  runTransaction,
  purgeExpiredHolds,
};
