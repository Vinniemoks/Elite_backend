const request = require('supertest');
const bcrypt = require('bcrypt');
const app = require('../src/server');
const { prisma } = require('../src/config/database');

const ADMIN_EMAIL = 'svc-admin@example.com';
const LEAD_EMAIL = 'lead@example.com';

let adminToken;
let requestId;

describe('Service requests (full-package leads)', () => {
  beforeAll(async () => {
    await prisma.$connect();
    await prisma.serviceRequest.deleteMany({ where: { email: LEAD_EMAIL } });
    await prisma.user.deleteMany({ where: { email: ADMIN_EMAIL } });

    await prisma.user.create({
      data: {
        email: ADMIN_EMAIL,
        password: await bcrypt.hash('password123', 10),
        firstName: 'Staff',
        lastName: 'Member',
        userType: 'ADMIN',
        status: 'ACTIVE',
        emailVerified: true
      }
    });

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: ADMIN_EMAIL, password: 'password123' });
    adminToken = login.body.data.accessToken;
  });

  afterAll(async () => {
    await prisma.serviceRequest.deleteMany({ where: { email: LEAD_EMAIL } });
    await prisma.user.deleteMany({ where: { email: ADMIN_EMAIL } });
    await prisma.$disconnect();
  });

  it('accepts a public airport-transfer request without login', async () => {
    const res = await request(app).post('/api/services/request').send({
      type: 'AIRPORT_TRANSFER',
      name: 'Lead Person',
      email: LEAD_EMAIL,
      phone: '+254700111222',
      preferredDate: '2026-09-01',
      details: 'Arriving on KQ101 at 6am, 2 passengers'
    });

    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
    requestId = res.body.data.id;
  });

  it('rejects an invalid service type', async () => {
    const res = await request(app).post('/api/services/request').send({
      type: 'YACHT_RENTAL',
      name: 'Lead Person',
      email: LEAD_EMAIL
    });

    expect(res.statusCode).toBe(400);
  });

  it('rejects the staff list without admin auth', async () => {
    const res = await request(app).get('/api/services/requests');
    expect(res.statusCode).toBe(401);
  });

  it('staff can list requests with contact details', async () => {
    const res = await request(app)
      .get('/api/services/requests')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.statusCode).toBe(200);
    const found = res.body.data.requests.find((r) => r.id === requestId);
    expect(found).toBeTruthy();
    expect(found.email).toBe(LEAD_EMAIL);
    expect(found.phone).toBe('+254700111222');
    expect(typeof res.body.data.newCount).toBe('number');
  });

  it('staff can update status and notes', async () => {
    const res = await request(app)
      .patch(`/api/services/requests/${requestId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'IN_PROGRESS', staffNotes: 'Called customer, confirming flight number' });

    expect(res.statusCode).toBe(200);
    expect(res.body.data.status).toBe('IN_PROGRESS');
    expect(res.body.data.staffNotes).toContain('Called customer');
  });

  it('contact form messages become GENERAL leads', async () => {
    const res = await request(app).post('/api/contact').send({
      name: 'Contact Person',
      email: LEAD_EMAIL,
      subject: 'Trip question',
      message: 'Do you organize trips to Lamu island?'
    });

    expect(res.statusCode).toBe(200);

    const lead = await prisma.serviceRequest.findFirst({
      where: { email: LEAD_EMAIL, type: 'GENERAL' }
    });
    expect(lead).toBeTruthy();
    expect(lead.details).toContain('Lamu');
  });
});
