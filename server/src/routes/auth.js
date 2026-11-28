const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const prisma = require('../lib/prisma');
const { ApiError } = require('../middleware/error');
const { validate } = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const { signAccess, signRefresh, verifyRefresh } = require('../utils/jwt');
const { publicUser } = require('../utils/serializers');
const config = require('../config');

const registerSchema = z.object({
  email: z.string().email().max(120),
  password: z.string().min(8).max(72),
  displayName: z.string().min(2).max(50),
  skillLevel: z.number().int().min(1).max(5),
  bio: z.string().max(300).optional(),
  city: z.string().max(80).optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1).max(72),
});

function refreshCookieOptions() {
  return {
    httpOnly: true,
    // Production: client (Vercel) and API are on different sites, so the cookie
    // must be SameSite=None; Secure to be sent on cross-site fetches.
    secure: config.isProd,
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

router.post('/register', validate(registerSchema), async (req, res, next) => {
  try {
    const { email, password, ...profile } = req.body;
    const exists = await prisma.user.findUnique({ where: { email } });
    if (exists) throw new ApiError(409, 'EMAIL_TAKEN', 'An account with this email already exists');
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: { email, passwordHash, profile: { create: profile } },
      include: { profile: true },
    });
    const accessToken = await issueTokens(res, user);
    res.status(201).json({ user: publicUser(user), accessToken });
  } catch (e) {
    next(e);
  }
});

router.post('/login', validate(loginSchema), async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await prisma.user.findUnique({ where: { email }, include: { profile: true } });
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
  res.clearCookie('rp_refresh', { path: '/api/auth' });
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
