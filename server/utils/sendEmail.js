import logger from './logger.js';

// Sends email through the Brevo transactional HTTP API (no extra
// dependency: Node's built-in fetch). Reads only environment variable
// names, never values from code or commits:
//   BREVO_API_KEY - Brevo API key, set in the hosting dashboard only.
//   EMAIL_FROM    - Verified sender address (must be verified in Brevo).
// If either is missing, sending is skipped and the caller must still
// return a generic response, so an attacker cannot tell whether an
// email address is registered.
const sendMail = async ({ to, subject, html, label }) => {
  const apiKey = process.env.BREVO_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    logger.warn(`${label} email not sent: BREVO_API_KEY or EMAIL_FROM is not set`);
    return false;
  }
  try {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': apiKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        sender: { name: 'Penlix', email: from },
        to: [{ email: to }],
        subject,
        htmlContent: html,
      }),
    });
    if (!res.ok) {
      logger.warn({ status: res.status }, `${label} email was not accepted by the email service`);
      return false;
    }
    return true;
  } catch (err) {
    logger.warn({ err: err.message }, `${label} email failed to send`);
    return false;
  }
};

export const sendPasswordResetEmail = ({ to, resetUrl }) => sendMail({
  to,
  subject: 'Reset your Penlix password',
  html: `<p>You asked to reset your Penlix password. Click the link below to set a new password. The link expires in 1 hour.</p><p><a href="${resetUrl}">Reset your password</a></p><p>If you did not ask for this, you can safely ignore this email.</p>`,
  label: 'Password reset',
});

export const sendVerificationEmail = ({ to, verifyUrl }) => sendMail({
  to,
  subject: 'Verify your Penlix email',
  html: `<p>Welcome to Penlix. Click the link below to verify your email address and get your 20 free credits. The link expires in 24 hours.</p><p><a href="${verifyUrl}">Verify your email</a></p><p>If you did not create a Penlix account, you can safely ignore this email.</p>`,
  label: 'Verification',
});

export const sendTwoFactorEmail = ({ to, code }) => sendMail({
  to,
  subject: 'Your Penlix sign-in code',
  html: `<p>Your Penlix sign-in code is:</p><p style="font-size: 32px; font-weight: bold; letter-spacing: 4px;">${code}</p><p>It expires in 10 minutes.</p><p>If you did not try to sign in, you can safely ignore this email.</p>`,
  label: 'Two-step verification',
});

// Thanks note when an admin marks a bug/suggestion report as fixed.
export const sendFeedbackThanksEmail = ({ to, name, category, page }) => {
  const kind = category === 'Bug' ? 'the bug you reported' : category === 'Suggestion' ? 'the suggestion you shared' : 'the feedback you shared';
  return sendMail({
    to,
    subject: 'Thanks for helping improve Penlix',
    html: `<p>Hi ${name || 'there'},</p><p>Thank you for reporting ${kind} on ${page} — it has been fixed.</p><p>Your feedback makes Penlix better for everyone. Please keep sharing what you find.</p><p>— The Penlix team</p>`,
    label: 'Feedback thanks',
  });
};

export default sendPasswordResetEmail;
