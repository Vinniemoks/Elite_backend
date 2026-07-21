// Test setup file - runs before all tests

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret';
process.env.JWT_REFRESH_SECRET = 'test_refresh_secret';
// Priority: explicit TEST_DATABASE_URL, then an injected DATABASE_URL (CI),
// then the local dev fallback. The local .env is loaded later by dotenv and
// never overrides these, so tests can't touch the dev database by accident.
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ||
  process.env.DATABASE_URL ||
  'postgresql://User@localhost:5432/elite_events_test?schema=public';
process.env.REDIS_ENABLED = 'false';
process.env.AUTO_VERIFY_EMAIL = 'true';
process.env.SENDGRID_API_KEY = '';

// Mock external services
jest.mock('@sendgrid/mail');
jest.mock('africastalking');
jest.mock('stripe');

// Global test timeout
jest.setTimeout(15000);
