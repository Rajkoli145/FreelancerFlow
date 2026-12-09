/**
 * Jest setupFiles — runs in every test worker before any test module (and
 * before src/config/config.js is required), so config validation sees usable
 * values and each suite knows where the shared in-memory MongoDB lives.
 *
 * A local .env.test is loaded when present, but the fallbacks below keep the
 * suite runnable out of the box (and in CI) without committing an environment file.
 */
const fs = require('fs');
const path = require('path');

require('dotenv').config({ path: path.resolve(__dirname, '../../../.env.test') });

process.env.NODE_ENV = process.env.NODE_ENV || 'test';

if (!process.env.MONGO_URI) {
  // Only used to satisfy config validation; the tests connect to the in-memory
  // server started by globalSetup.
  process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/freelancerflow-test';
}

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  process.env.JWT_SECRET = 'test-only-jwt-secret-do-not-use-in-production-000000';
}

process.env.JWT_EXPIRE = process.env.JWT_EXPIRE || '7d';
process.env.FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';
process.env.ENABLE_SWAGGER = 'false';

// The URI file is written by globalSetup, which runs before setupFiles.
const mongoUriFile = path.join(__dirname, '.mongo-uri');
if (fs.existsSync(mongoUriFile)) {
  process.env.MONGO_URI_TEST = fs.readFileSync(mongoUriFile, 'utf8').trim();
}
