const sgMail = require('@sendgrid/mail');

// SendGrid is only active when an API key is configured. Without one
// (e.g. local development) emails are logged to the console instead,
// so auth and booking flows keep working end-to-end.
const EMAIL_ENABLED = Boolean(process.env.SENDGRID_API_KEY);

if (EMAIL_ENABLED) {
  sgMail.setApiKey(process.env.SENDGRID_API_KEY);
}

const sendEmail = async ({ to, subject, html, text }) => {
  const msg = {
    to,
    from: process.env.EMAIL_FROM || process.env.FROM_EMAIL || 'noreply@elitetours.co.ke',
    subject,
    text,
    html
  };

  if (!EMAIL_ENABLED) {
    console.log(`[email disabled] Would send to ${to}: "${subject}"`);
    return { success: true, skipped: true };
  }

  try {
    await sgMail.send(msg);
    console.log(`Email sent to ${to}`);
    return { success: true };
  } catch (error) {
    console.error('Email sending failed:', error);
    throw error;
  }
};

module.exports = { sendEmail, EMAIL_ENABLED };
