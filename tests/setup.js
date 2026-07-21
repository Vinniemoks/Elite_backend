// Test setup file - runs before all tests

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret';
process.env.JWT_REFRESH_SECRET = 'test_refresh_secret';
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL || 'postgresql://User@localhost:5432/elite_events_test?schema=public';
process.env.REDIS_ENABLED = 'false';
process.env.AUTO_VERIFY_EMAIL = 'true';
process.env.SENDGRID_API_KEY = '';

// Mock external services
jest.mock('@sendgrid/mail');
jest.mock('africastalking');
jest.mock('stripe');

// Global test timeout
jest.setTimeout(15000);
