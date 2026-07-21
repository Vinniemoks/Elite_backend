const request = require('supertest');
const bcrypt = require('bcrypt');
const app = require('../src/server');
const { prisma } = require('../src/config/database');

// End-to-end API flow: guide + experience + tourist booking + review + contact

const GUIDE_EMAIL = 'it-guide@example.com';
const TOURIST_EMAIL = 'it-tourist@example.com';

let guideToken;
let touristToken;
let guideId;
let experienceId;
let bookingId;

async function cleanup() {
  const users = await prisma.user.findMany({
    where: { email: { in: [GUIDE_EMAIL, TOURIST_EMAIL] } },
    include: { guide: true }
  });
  const userIds = users.map((u) => u.id);
  const guideIds = users.filter((u) => u.guide).map((u) => u.guide.id);

  // Bookings do not cascade from users, so remove them first
  await prisma.booking.deleteMany({
    where: { OR: [{ touristId: { in: userIds } }, { guideId: { in: guideIds } }] }
  });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
}

describe('API integration', () => {
  beforeAll(async () => {
    await prisma.$connect();
    await cleanup();

    // Create a verified guide directly (application review is a separate flow)
    const password = await bcrypt.hash('password123', 10);
    const guideUser = await prisma.user.create({
      data: {
        email: GUIDE_EMAIL,
        password,
        firstName: 'Grace',
        lastName: 'Guide',
        userType: 'GUIDE',
        status: 'ACTIVE',
        emailVerified: true,
        guide: {
          create: {
            bio: 'Integration test guide',
            region: 'Nairobi',
            languages: ['English'],
            specializations: ['City Tours'],
            yearsOfExperience: 5,
            isVerified: true
          }
        }
      },
      include: { guide: true }
    });
    guideId = guideUser.guide.id;

    // Tourist registers through the API
    await request(app).post('/api/auth/register').send({
      email: TOURIST_EMAIL,
      password: 'password123',
      firstName: 'Tom',
      lastName: 'Tourist'
    });

    const guideLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: GUIDE_EMAIL, password: 'password123' });
    guideToken = guideLogin.body.data.accessToken;

    const touristLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: TOURIST_EMAIL, password: 'password123' });
    touristToken = touristLogin.body.data.accessToken;
  });

  afterAll(async () => {
    await cleanup();
    await prisma.$disconnect();
  });

  describe('Experiences', () => {
    it('guide can create an experience', async () => {
      const res = await request(app)
        .post('/api/experiences')
        .set('Authorization', `Bearer ${guideToken}`)
        .send({
          title: 'Integration Test Tour',
          description: 'A tour created by the integration test',
          category: 'cultural',
          location: 'Nairobi',
          duration: 180,
          maxGroupSize: 5,
          pricePerPerson: 40,
          meetingPoint: 'Test Meeting Point'
        });

      expect(res.statusCode).toBe(201);
      expect(res.body.data).toHaveProperty('id');
      experienceId = res.body.data.id;
    });

    it('tourist cannot create an experience', async () => {
      const res = await request(app)
        .post('/api/experiences')
        .set('Authorization', `Bearer ${touristToken}`)
        .send({
          title: 'Nope',
          description: 'Tourist should not create this',
          category: 'cultural',
          location: 'Nairobi',
          duration: 60,
          maxGroupSize: 2,
          pricePerPerson: 10,
          meetingPoint: 'Nowhere'
        });

      expect(res.statusCode).toBe(403);
    });

    it('lists active experiences publicly', async () => {
      // New experiences start as DRAFT; publish ours first
      await request(app)
        .put(`/api/experiences/${experienceId}`)
        .set('Authorization', `Bearer ${guideToken}`)
        .send({ status: 'ACTIVE' });

      const res = await request(app).get('/api/experiences?limit=50');

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      const ids = res.body.data.experiences.map((e) => e.id);
      expect(ids).toContain(experienceId);
    });

    it('filters experiences by category', async () => {
      const res = await request(app).get('/api/experiences?category=cultural&limit=50');

      expect(res.statusCode).toBe(200);
      expect(res.body.data.experiences.every((e) => e.category === 'cultural')).toBe(true);
    });
  });

  describe('Bookings', () => {
    const futureDate = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)
      .toISOString()
      .split('T')[0];

    it('rejects booking without authentication', async () => {
      const res = await request(app).post('/api/bookings').send({
        experienceId,
        bookingDate: futureDate,
        guestCount: 2
      });

      expect(res.statusCode).toBe(401);
    });

    it('tourist can create a booking', async () => {
      const res = await request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${touristToken}`)
        .send({
          experienceId,
          bookingDate: futureDate,
          startTime: '10:00',
          guestCount: 2,
          notes: 'Vegetarian meals please'
        });

      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
      bookingId = res.body.data.booking.id;
      expect(Number(res.body.data.booking.totalPrice)).toBe(80);
    });

    it('rejects a booking beyond max group size', async () => {
      const res = await request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${touristToken}`)
        .send({
          experienceId,
          bookingDate: futureDate,
          guestCount: 50
        });

      expect(res.statusCode).toBe(400);
    });

    it('tourist sees their bookings', async () => {
      const res = await request(app)
        .get('/api/bookings')
        .set('Authorization', `Bearer ${touristToken}`);

      expect(res.statusCode).toBe(200);
      const ids = res.body.data.map((b) => b.id);
      expect(ids).toContain(bookingId);
    });

    it('guide can confirm the booking', async () => {
      const res = await request(app)
        .patch(`/api/bookings/${bookingId}/status`)
        .set('Authorization', `Bearer ${guideToken}`)
        .send({ status: 'CONFIRMED' });

      expect(res.statusCode).toBe(200);
      expect(res.body.data.status).toBe('CONFIRMED');
    });

    it('tourist cannot confirm their own booking', async () => {
      const res = await request(app)
        .patch(`/api/bookings/${bookingId}/status`)
        .set('Authorization', `Bearer ${touristToken}`)
        .send({ status: 'CONFIRMED' });

      expect(res.statusCode).toBe(403);
    });
  });

  describe('Contact form', () => {
    it('accepts a valid message', async () => {
      const res = await request(app).post('/api/contact').send({
        name: 'Test Person',
        email: 'person@example.com',
        subject: 'Hello',
        message: 'This is a valid contact message.'
      });

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('rejects a too-short message', async () => {
      const res = await request(app).post('/api/contact').send({
        name: 'Test Person',
        email: 'person@example.com',
        message: 'short'
      });

      expect(res.statusCode).toBe(400);
    });
  });

  describe('Health', () => {
    it('reports service status', async () => {
      const res = await request(app).get('/health');
      expect(res.statusCode).toBe(200);
      expect(res.body.services.database).toBe('connected');
    });
  });
});
