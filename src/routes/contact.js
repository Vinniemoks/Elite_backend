const express = require('express');
const { body } = require('express-validator');
const router = express.Router();
const { validate } = require('../middleware/validation');
const { sendEmail } = require('../config/email');
const { prisma } = require('../config/database');

const CONTACT_INBOX = process.env.CONTACT_INBOX || process.env.EMAIL_FROM || 'info@elitetours.co.ke';

/**
 * Receive a contact-form message.
 * Delivered to the team inbox via email when SendGrid is configured;
 * always logged server-side so no message is lost in development.
 * @route POST /api/contact
 */
router.post(
  '/',
  [
    body('name').trim().notEmpty().isLength({ max: 200 }),
    body('email').isEmail().normalizeEmail(),
    body('phone').optional({ values: 'falsy' }).trim().isLength({ max: 30 }),
    body('subject').optional({ values: 'falsy' }).trim().isLength({ max: 200 }),
    body('message').trim().isLength({ min: 10, max: 5000 }),
    validate
  ],
  async (req, res) => {
    const { name, email, phone, subject, message } = req.body;

    console.log(`[contact] ${new Date().toISOString()} from ${name} <${email}>: ${subject || '(no subject)'}`);

    // Store as a lead so it appears in the staff portal
    try {
      await prisma.serviceRequest.create({
        data: {
          type: 'GENERAL',
          name,
          email,
          phone,
          details: `${subject ? `[${subject}] ` : ''}${message}`
        }
      });
    } catch (dbError) {
      console.error('Failed to store contact message as lead:', dbError.message);
    }

    try {
      await sendEmail({
        to: CONTACT_INBOX,
        subject: `[Contact Form] ${subject || 'New message'} - from ${name}`,
        text: `Name: ${name}\nEmail: ${email}\nPhone: ${phone || 'n/a'}\n\n${message}`,
        html: `
          <h2>New contact form message</h2>
          <p><strong>Name:</strong> ${name}</p>
          <p><strong>Email:</strong> ${email}</p>
          <p><strong>Phone:</strong> ${phone || 'n/a'}</p>
          <p><strong>Subject:</strong> ${subject || '(no subject)'}</p>
          <hr>
          <p>${String(message).replace(/</g, '&lt;').replace(/\n/g, '<br>')}</p>
        `
      });
    } catch (error) {
      // Message is already logged; do not fail the user's request
      console.error('Contact email delivery failed:', error.message);
    }

    res.status(200).json({
      success: true,
      message: "Thanks for reaching out! We'll get back to you within 24 hours."
    });
  }
);

module.exports = router;
