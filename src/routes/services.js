const express = require('express');
const { body, param } = require('express-validator');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const { prisma } = require('../config/database');
const { validate } = require('../middleware/validation');
const { protect, restrictTo, optionalAuth } = require('../middleware/auth');
const { sendEmail } = require('../config/email');

const SERVICE_TYPES = [
  'AIRPORT_TRANSFER',
  'DESTINATION_TRIP',
  'CONSULTATION',
  'SECURITY',
  'CAR_HIRE',
  'GENERAL'
];

const STATUSES = ['NEW', 'IN_PROGRESS', 'CLOSED'];

const SERVICE_LABELS = {
  AIRPORT_TRANSFER: 'Airport Pickup & Transfer',
  DESTINATION_TRIP: 'Destination Trip',
  CONSULTATION: 'Free Travel Consultation',
  SECURITY: 'Private Security',
  CAR_HIRE: 'Car Hire',
  GENERAL: 'General Inquiry'
};

const requestLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'Too many requests, please try again later',
  skip: () => process.env.NODE_ENV === 'test'
});

/**
 * Submit a service request / lead (public - no account required).
 * Shows up immediately in the staff portal.
 * @route POST /api/services/request
 */
router.post(
  '/request',
  requestLimiter,
  optionalAuth,
  [
    body('type').isIn(SERVICE_TYPES),
    body('name').trim().notEmpty().isLength({ max: 200 }),
    body('email').isEmail().normalizeEmail(),
    body('phone').optional({ values: 'falsy' }).trim().isLength({ max: 30 }),
    body('preferredDate').optional({ values: 'falsy' }).isISO8601(),
    body('details').optional({ values: 'falsy' }).trim().isLength({ max: 5000 }),
    validate
  ],
  async (req, res, next) => {
    try {
      const { type, name, email, phone, preferredDate, details } = req.body;

      const serviceRequest = await prisma.serviceRequest.create({
        data: {
          type,
          name,
          email,
          phone,
          preferredDate: preferredDate ? new Date(preferredDate) : null,
          details,
          userId: req.user ? req.user.id : null
        }
      });

      // Best-effort notification to the team inbox
      const inbox = process.env.CONTACT_INBOX || process.env.EMAIL_FROM || 'info@elitetours.co.ke';
      try {
        await sendEmail({
          to: inbox,
          subject: `[New Lead] ${SERVICE_LABELS[type]} - ${name}`,
          text: `Service: ${SERVICE_LABELS[type]}\nName: ${name}\nEmail: ${email}\nPhone: ${phone || 'n/a'}\nPreferred date: ${preferredDate || 'n/a'}\n\n${details || ''}`,
          html: `
            <h2>New service request</h2>
            <p><strong>Service:</strong> ${SERVICE_LABELS[type]}</p>
            <p><strong>Name:</strong> ${name}</p>
            <p><strong>Email:</strong> ${email}</p>
            <p><strong>Phone:</strong> ${phone || 'n/a'}</p>
            <p><strong>Preferred date:</strong> ${preferredDate || 'n/a'}</p>
            <hr>
            <p>${String(details || '').replace(/</g, '&lt;').replace(/\n/g, '<br>')}</p>
          `
        });
      } catch (emailError) {
        console.error('Lead notification email failed:', emailError.message);
      }

      res.status(201).json({
        success: true,
        message: 'Request received! Our team will contact you within a few hours.',
        data: { id: serviceRequest.id, type: serviceRequest.type, status: serviceRequest.status }
      });
    } catch (error) {
      next(error);
    }
  }
);

// ---- Staff endpoints ----------------------------------------------------

router.use(protect);
router.use(restrictTo('ADMIN'));

/**
 * List service requests for the staff portal.
 * @route GET /api/services/requests?status=NEW&type=CAR_HIRE
 */
router.get('/requests', async (req, res, next) => {
  try {
    const { status, type, page = 1, limit = 50 } = req.query;

    const filter = {};
    if (status && STATUSES.includes(status)) filter.status = status;
    if (type && SERVICE_TYPES.includes(type)) filter.type = type;

    const [requests, total, newCount] = await Promise.all([
      prisma.serviceRequest.findMany({
        where: filter,
        orderBy: { createdAt: 'desc' },
        skip: (parseInt(page, 10) - 1) * parseInt(limit, 10),
        take: parseInt(limit, 10)
      }),
      prisma.serviceRequest.count({ where: filter }),
      prisma.serviceRequest.count({ where: { status: 'NEW' } })
    ]);

    res.status(200).json({
      success: true,
      data: { requests, total, newCount }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Update a service request's status / staff notes.
 * @route PATCH /api/services/requests/:id
 */
router.patch(
  '/requests/:id',
  [
    param('id').isUUID(),
    body('status').optional().isIn(STATUSES),
    body('staffNotes').optional({ values: 'falsy' }).trim().isLength({ max: 5000 }),
    validate
  ],
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const { status, staffNotes } = req.body;

      const existing = await prisma.serviceRequest.findUnique({ where: { id } });
      if (!existing) {
        return res.status(404).json({ success: false, message: 'Service request not found' });
      }

      const updated = await prisma.serviceRequest.update({
        where: { id },
        data: {
          ...(status && { status }),
          ...(staffNotes !== undefined && { staffNotes })
        }
      });

      res.status(200).json({ success: true, data: updated });
    } catch (error) {
      next(error);
    }
  }
);

module.exports = router;
