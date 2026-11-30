const nodemailer = require('nodemailer');
const config = require('../config');
const { ApiError } = require('../middleware/error');

let transport = null;

function getTransport() {
  if (!config.smtp.host) return null;
  if (!transport) {
    transport = nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.port === 465,
      auth: { user: config.smtp.user, pass: config.smtp.pass },
    });
  }
  return transport;
}

// Returns 'email' when sent, or 'console' when SMTP isn't configured (dev only).
async function sendSignupCode(email, code) {
  const mailer = getTransport();
  const minutes = Math.round(config.otp.ttlMs / 60000);

  if (mailer && (!config.smtp.user || !config.smtp.pass)) {
    console.error(
      'SMTP_HOST is set but SMTP_USER or SMTP_PASS is empty. If the value contains # or spaces, ' +
        'wrap it in double quotes in .env. For Gmail, SMTP_PASS must be a 16-letter App Password.'
    );
    throw new ApiError(500, 'EMAIL_NOT_CONFIGURED', "We couldn't send the code. Email isn't set up correctly yet.");
  }

  if (!mailer) {
    if (config.isProd) {
      throw new ApiError(500, 'EMAIL_NOT_CONFIGURED', 'Sign-up emails are not set up yet. Please try again later.');
    }
    console.log(`[dev] RallyPoint sign-up code for ${email}: ${code} (set SMTP_* in .env to email it)`);
    return 'console';
  }

  try {
    await mailer.sendMail({
      from: config.smtp.from,
      to: email,
      subject: `${code} is your RallyPoint code`,
      text: `Your RallyPoint verification code is ${code}.\n\nIt expires in ${minutes} minutes. If you didn't try to sign up, you can ignore this email.`,
      html: `<!doctype html>
<html><body style="margin:0;padding:32px 16px;background:#F7F6F0;font-family:Arial,Helvetica,sans-serif;color:#0F241A">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:440px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden">
    <tr><td style="background:#0F3D2E;padding:20px 28px;color:#F7F6F0;font-weight:800;font-size:18px">
      <span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:#C6FF3D;margin-right:8px"></span>RallyPoint
    </td></tr>
    <tr><td style="padding:28px">
      <p style="margin:0 0 12px;font-size:15px">Your verification code is</p>
      <p style="margin:0 0 20px;font-size:34px;font-weight:700;letter-spacing:8px;font-family:'Courier New',monospace">${code}</p>
      <p style="margin:0;font-size:13px;color:#5C6B62">It expires in ${minutes} minutes. If you didn't try to sign up, you can ignore this email.</p>
    </td></tr>
  </table>
</body></html>`,
    });
  } catch (err) {
    console.error('Failed to send sign-up code:', err.message);
    throw new ApiError(502, 'EMAIL_FAILED', "We couldn't send the code. Please try again in a minute.");
  }
  return 'email';
}

module.exports = { sendSignupCode };
