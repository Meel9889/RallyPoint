require('dotenv').config();

module.exports = {
  port: Number(process.env.PORT) || 4000,
  // One or more allowed front-end origins, comma-separated
  // (e.g. https://rallypoint.vercel.app,http://localhost:5173).
  clientOrigin: (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean),
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET || 'dev-access-secret-change-me',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || 'dev-refresh-secret-change-me',
  accessTtl: '15m',
  refreshTtl: '7d',
  isProd: process.env.NODE_ENV === 'production',

  // Outgoing mail for sign-up codes. With no SMTP_HOST in development the
  // code is printed to the server console instead of emailed.
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT) || 465,
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.MAIL_FROM || process.env.SMTP_USER || '',
  },
  otp: {
    length: 6,
    ttlMs: 10 * 60 * 1000, // code valid for 10 minutes
    resendMs: 60 * 1000, // wait between sends
    maxAttempts: 5, // wrong guesses before a new code is needed
    signupTtl: '30m', // time to finish the profile after verifying
  },
};
