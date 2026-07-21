const request = require('supertest');
const app = require('../src/server');
const { prisma } = require('../src/config/database');

const TEST_EMAIL = 'auth-test@example.com';

describe('Authentication', () => {
  beforeAll(async () => {
    await prisma.$connect();
    await prisma.user.deleteMany({ where: { email: TEST_EMAIL } });
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: TEST_EMAIL } });
    await prisma.$disconnect();
  });

  describe('POST /api/auth/register', () => {
    it('should register a new user', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          email: TEST_EMAIL,
          password: 'password123',
          firstName: 'John',
          lastName: 'Doe'
        });

      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('id');
      expect(res.body.data.email).toBe(TEST_EMAIL);
    });

    it('should reject a duplicate email', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          email: TEST_EMAIL,
          password: 'password123',
          firstName: 'John',
          lastName: 'Doe'
        });

      expect(res.statusCode).toBe(400);
    });

    it('should not register with invalid email', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          email: 'invalid-email',
          password: 'password123',
          firstName: 'John',
          lastName: 'Doe'
        });

      expect(res.statusCode).toBe(400);
    });

    it('should not register with a short password', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          email: 'short-pw@example.com',
          password: 'short',
          firstName: 'John',
          lastName: 'Doe'
        });

      expect(res.statusCode).toBe(400);
    });

    it('should not allow self-registration as admin', async () => {
      const email = 'wannabe-admin@example.com';
      await prisma.user.deleteMany({ where: { email } });

      const res = await request(app)
        .post('/api/auth/register')
        .send({
          email,
          password: 'password123',
          firstName: 'Sneaky',
          lastName: 'User',
          userType: 'ADMIN'
        });

      expect(res.statusCode).toBe(201);
      expect(res.body.data.userType).toBe('TOURIST');

      await prisma.user.deleteMany({ where: { email } });
    });
  });

  describe('POST /api/auth/login', () => {
    it('should login with valid credentials', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: TEST_EMAIL,
          password: 'password123'
        });

      expect(res.statusCode).toBe(200);
      expect(res.body.data).toHaveProperty('accessToken');
      expect(res.body.data).toHaveProperty('refreshToken');
      expect(res.body.data.user.email).toBe(TEST_EMAIL);
    });

    it('should not login with invalid credentials', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: TEST_EMAIL,
          password: 'wrongpassword'
        });

      expect(res.statusCode).toBe(401);
    });

    it('should not login an unknown user', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'nobody@example.com',
          password: 'password123'
        });

      expect(res.statusCode).toBe(401);
    });
  });

  describe('POST /api/auth/refresh-token', () => {
    it('should issue new tokens for a valid refresh token', async () => {
      const login = await request(app)
        .post('/api/auth/login')
        .send({ email: TEST_EMAIL, password: 'password123' });

      const res = await request(app)
        .post('/api/auth/refresh-token')
        .send({ refreshToken: login.body.data.refreshToken });

      expect(res.statusCode).toBe(200);
      expect(res.body.data).toHaveProperty('accessToken');
    });

    it('should reject a missing refresh token', async () => {
      const res = await request(app).post('/api/auth/refresh-token').send({});
      expect(res.statusCode).toBe(400);
    });
  });
});
