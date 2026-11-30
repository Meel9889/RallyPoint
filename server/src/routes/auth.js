const router = require('express').Router();
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const prisma = require('../lib/prisma');
const { ApiError } = require('../middleware/error');
const { validate } = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const {
  signAccess,
  signRefresh,
  verifyRefresh,
  signSignup,
  verifySignup,
} = require('../utils/jwt');
const { publicUser } = require('../utils/serializers');
const { sendSignupCode } = require('../lib/mailer');
const config = require('../config');

// ---- Field rules (shared wording with the client) --------------------------

// New accounts: Gmail only, stored trimmed + lowercased.
const gmailField = z
  .string({ required_error: 'Enter your Gmail address' })
  .trim()
  .toLowerCase()
  .max(120, 'That email is too long')
  .email('Enter a valid email address')
  .regex(/^[a-z0-9._%+-]+@gmail\.com$/, 'Use a Gmail address (ending in @gmail.com)');

// 8–72 chars (bcrypt limit) with a lowercase letter, an uppercase letter and a number.
const passwordField = z
  .string({ required_error: 'Enter a password' })
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .regex(/[a-z]/, 'Password needs a lowercase letter')
  .regex(/[A-Z]/, 'Password needs an uppercase letter')
  .regex(/[0-9]/, 'Password needs a number');

const startSchema = z.object({ email: gmailField });

const verifySchema = z.object({
  email: gmailField,
  code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code'),
});

const registerSchema = z.object({
  signupToken: z.string({ required_error: 'Verify your email first' }).min(1, 'Verify your email first'),
  password: passwordField,
  displayName: z
    .string({ required_error: 'Enter a display name' })
    .trim()
    .min(2, 'Display name must be at least 2 characters')
    .max(50, 'Display name must be at most 50 characters'),
  skillLevel: z.number().int().min(1).max(5),
  bio: z.string().max(300, 'Bio must be at most 300 characters').optional(),
  city: z.string().max(80, 'City must be at most 80 characters').optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
});

// Login accepts any existing address (seed/demo accounts aren't Gmail).
const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password').max(72),
});

// Case-insensitive lookup so "Name@gmail.com" and "name@gmail.com" match,
// including accounts created before emails were lowercased.
const findUserByEmail = (email, include) =>
  prisma.user.findFirst({ where: { email: { equals: email, mode: 'insensitive' } }, include });

// ---- One-time codes ---------------------------------------------------------

const hashCode = (email, code) =>
  crypto.createHmac('sha256', config.jwtAccessSecret).update(`${email}:${code}`).digest('hex');

const sameHash = (a, b) =>
  a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

const newCode = () => String(crypto.randomInt(0, 10 ** config.otp.length)).padStart(config.otp.length, '0');

function refreshCookieOptions() {
  return {
    httpOnly: true,
    secure: config.isProd,
    // In production the site (Vercel) and API live on different domains, so
    // the cookie must be SameSite=None (which requires Secure) to be sent.
    sameSite: config.isProd ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/api/auth',
  };
}

// Issue an access token, rotate + persist the refresh token, set the cookie.
async function issueTokens(res, user) {
  const accessToken = signAccess(user);
  const refreshToken = signRefresh(user);
  const refreshTokenHash = await bcrypt.hash(refreshToken, 10);
  await prisma.user.update({ where: { id: user.id }, data: { refreshTokenHash } });
  res.cookie('rp_refresh', refreshToken, refreshCookieOptions());
  return accessToken;
}

const EMAIL_TAKEN = () =>
  new ApiError(409, 'EMAIL_TAKEN', 'An account with this email already exists. Log in instead.');

// Step 1: email a 6-digit code to a Gmail address.
router.post('/register/start', validate(startSchema, { plain: true }), async (req, res, next) => {
  try {
    const { email } = req.body;
    if (await findUserByEmail(email)) throw EMAIL_TAKEN();

    const now = Date.now();
    const pending = await prisma.emailVerification.findUnique({ where: { email } });
    if (pending) {
      const waitMs = pending.lastSentAt.getTime() + config.otp.resendMs - now;
      if (waitMs > 0) {
        const s = Math.ceil(waitMs / 1000);
        throw new ApiError(429, 'OTP_COOLDOWN', `Please wait ${s}s before requesting another code.`);
      }
    }

    const code = newCode();
    const data = {
      codeHash: hashCode(email, code),
      expiresAt: new Date(now + config.otp.ttlMs),
      attempts: 0,
      lastSentAt: new Date(now),
      verifiedAt: null,
    };
    await prisma.emailVerification.upsert({ where: { email }, create: { email, ...data }, update: data });

    let delivery;
    try {
      delivery = await sendSignupCode(email, code);
    } catch (err) {
      // Don't leave a cooldown behind for a code that never arrived.
      await prisma.emailVerification.delete({ where: { email } }).catch(() => {});
      throw err;
    }

    res.json({
      ok: true,
      delivery, // 'email' | 'console' (dev without SMTP)
      expiresIn: config.otp.ttlMs / 1000,
      resendIn: config.otp.resendMs / 1000,
    });
  } catch (e) {
    next(e);
  }
});

// Step 2: check the code; returns a short-lived token for step 3.
router.post('/register/verify', validate(verifySchema, { plain: true }), async (req, res, next) => {
  try {
    const { email, code } = req.body;
    const pending = await prisma.emailVerification.findUnique({ where: { email } });
    if (!pending || pending.expiresAt.getTime() < Date.now()) {
      throw new ApiError(400, 'OTP_EXPIRED', 'This code has expired. Request a new one.');
    }
    if (pending.attempts >= config.otp.maxAttempts) {
      throw new ApiError(429, 'OTP_LOCKED', 'Too many wrong attempts. Request a new code.');
    }
    if (!sameHash(pending.codeHash, hashCode(email, code))) {
      const { attempts } = await prisma.emailVerification.update({
        where: { email },
        data: { attempts: { increment: 1 } },
      });
      const left = config.otp.maxAttempts - attempts;
      throw new ApiError(
        400,
        'OTP_INVALID',
        left > 0
          ? `That code isn't right. ${left} ${left === 1 ? 'try' : 'tries'} left.`
          : 'Too many wrong attempts. Request a new code.'
      );
    }

    await prisma.emailVerification.update({ where: { email }, data: { verifiedAt: new Date() } });
    res.json({ ok: true, signupToken: signSignup(email) });
  } catch (e) {
    next(e);
  }
});

// Step 3: create the account for the verified address.
router.post('/register', validate(registerSchema, { plain: true }), async (req, res, next) => {
  try {
    const { signupToken, password, ...profile } = req.body;

    let email;
    try {
      ({ email } = verifySignup(signupToken));
    } catch {
      throw new ApiError(401, 'SIGNUP_EXPIRED', 'Your email verification expired. Please verify again.');
    }
    // The verification row makes the token single-use.
    const pending = await prisma.emailVerification.findUnique({ where: { email } });
    if (!pending?.verifiedAt) {
      throw new ApiError(401, 'SIGNUP_EXPIRED', 'Your email verification expired. Please verify again.');
    }
    if (await findUserByEmail(email)) throw EMAIL_TAKEN();

    const passwordHash = await bcrypt.hash(password, 10);
    const [user] = await prisma.$transaction([
      prisma.user.create({
        data: { email, passwordHash, profile: { create: profile } },
        include: { profile: true },
      }),
      prisma.emailVerification.delete({ where: { email } }),
    ]);
    const accessToken = await issueTokens(res, user);
    res.status(201).json({ user: publicUser(user), accessToken });
  } catch (e) {
    if (e?.code === 'P2002') return next(EMAIL_TAKEN()); // unique race
    next(e);
  }
});

router.post('/login', validate(loginSchema, { plain: true }), async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await findUserByEmail(email, { profile: true });
    const ok = user && (await bcrypt.compare(password, user.passwordHash));
    if (!ok) throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    const accessToken = await issueTokens(res, user);
    res.json({ user: publicUser(user), accessToken });
  } catch (e) {
    next(e);
  }
});

router.post('/refresh', async (req, res, next) => {
  try {
    const token = req.cookies.rp_refresh;
    if (!token) throw new ApiError(401, 'UNAUTHENTICATED', 'No refresh token');
    let payload;
    try {
      payload = verifyRefresh(token);
    } catch {
      throw new ApiError(401, 'UNAUTHENTICATED', 'Invalid refresh token');
    }
    const user = await prisma.user.findUnique({ where: { id: payload.id } });
    const valid =
      user && user.refreshTokenHash && (await bcrypt.compare(token, user.refreshTokenHash));
    if (!valid) throw new ApiError(401, 'UNAUTHENTICATED', 'Refresh token revoked');
    const accessToken = await issueTokens(res, user); // rotate
    res.json({ accessToken });
  } catch (e) {
    next(e);
  }
});

router.post('/logout', requireAuth, async (req, res) => {
  await prisma.user
    .update({ where: { id: req.user.id }, data: { refreshTokenHash: null } })
    .catch(() => {});
  const { maxAge, ...clearOptions } = refreshCookieOptions(); // must match how it was set
  res.clearCookie('rp_refresh', clearOptions);
  res.json({ ok: true });
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: { profile: true },
    });
    if (!user) throw new ApiError(404, 'NOT_FOUND', 'User not found');
    res.json({ user: publicUser(user) });
  } catch (e) {
    next(e);
  }
});

module.exports = router;
