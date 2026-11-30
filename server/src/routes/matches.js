const router = require('express').Router();
const { z } = require('zod');
const prisma = require('../lib/prisma');
const { ApiError } = require('../middleware/error');
const { validate } = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const { emitMatchUpdate } = require('../socket');
const { boundingBox } = require('../utils/geo');

const createSchema = z.object({
  title: z.string().min(3).max(80),
  courtId: z.number().int(),
  scheduledAt: z.coerce
    .date()
    .refine((d) => d > new Date(), { message: 'scheduledAt must be in the future' }),
  durationMin: z.number().int().min(15).max(300),
  playerLimit: z.number().int().min(2).max(32),
  level: z.enum(['ALL', 'BEGINNER', 'INTERMEDIATE', 'ADVANCED']).optional(),
  communityId: z.number().int().optional(),
});

const detailInclude = {
  players: {
    include: { user: { include: { profile: true } } },
    orderBy: { joinedAt: 'asc' },
  },
  community: { select: { id: true, name: true, ownerId: true } },
  court: { select: { id: true, name: true, address: true } },
  creator: { include: { profile: { select: { displayName: true } } } },
};

async function getMatchDetail(id) {
  const match = await prisma.match.findUnique({ where: { id }, include: detailInclude });
  if (!match) throw new ApiError(404, 'MATCH_NOT_FOUND', 'Match not found');
  return { ...match, playerCount: match.players.length };
}

// Business-rule validation: no two overlapping matches for the same player.
// (Duplicate joins in the SAME match are a data rule - enforced by the
// UNIQUE(match_id, user_id) constraint and the explicit check below.)
async function hasScheduleConflict(userId, scheduledAt, durationMin, excludeMatchId) {
  const start = scheduledAt.getTime();
  const end = start + durationMin * 60000;
  const entries = await prisma.matchPlayer.findMany({
    where: {
      userId,
      match: { id: { not: excludeMatchId }, status: { in: ['OPEN', 'FULL'] } },
    },
    include: { match: true },
  });
  return entries.some(({ match: m }) => {
    const mStart = m.scheduledAt.getTime();
    const mEnd = mStart + m.durationMin * 60000;
    return start < mEnd && end > mStart;
  });
}

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const where = {};
    const status = req.query.status || 'OPEN';
    if (status !== 'all') where.status = status;
    if (req.query.communityId) where.communityId = Number(req.query.communityId);

    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const radiusKm = Number(req.query.radiusKm) || 50;
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      const box = boundingBox(lat, lng, radiusKm);
      where.AND = [
        { lat: { gte: box.latMin, lte: box.latMax } },
        { lng: { gte: box.lngMin, lte: box.lngMax } },
      ];
    }

    const matches = await prisma.match.findMany({
      where,
      include: {
        players: { select: { userId: true } },
        community: { select: { id: true, name: true } },
      },
      orderBy: { scheduledAt: 'asc' },
    });
    res.json({ matches: matches.map((m) => ({ ...m, playerCount: m.players.length })) });
  } catch (e) {
    next(e);
  }
});

router.get('/mine', requireAuth, async (req, res, next) => {
  try {
    const matches = await prisma.match.findMany({
      where: {
        OR: [{ creatorId: req.user.id }, { players: { some: { userId: req.user.id } } }],
        status: { in: ['OPEN', 'FULL'] },
        scheduledAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      },
      include: {
        players: { select: { userId: true } },
        community: { select: { id: true, name: true } },
      },
      orderBy: { scheduledAt: 'asc' },
    });
    res.json({ matches: matches.map((m) => ({ ...m, playerCount: m.players.length })) });
  } catch (e) {
    next(e);
  }
});

router.post('/', requireAuth, validate(createSchema), async (req, res, next) => {
  try {
    const data = req.body;
    const court = await prisma.court.findUnique({ where: { id: data.courtId } });
    if (!court) throw new ApiError(400, 'COURT_NOT_FOUND', 'Pick a court from the list');
    if (data.communityId) {
      const membership = await prisma.communityMember.findUnique({
        where: { communityId_userId: { communityId: data.communityId, userId: req.user.id } },
      });
      if (!membership) {
        throw new ApiError(403, 'NOT_A_MEMBER', 'Join the community before posting a match there');
      }
    }
    const match = await prisma.match.create({
      data: {
        title: data.title,
        venue: court.name,
        city: court.city,
        lat: court.lat,
        lng: court.lng,
        courtId: court.id,
        scheduledAt: data.scheduledAt,
        durationMin: data.durationMin,
        playerLimit: data.playerLimit,
        level: data.level ?? 'ALL',
        communityId: data.communityId || null,
        creatorId: req.user.id,
        players: { create: { userId: req.user.id } },
      },
    });
    await prisma.activity.create({
      data: { userId: req.user.id, type: 'MATCH_CREATED', matchId: match.id },
    });
    emitMatchUpdate(match.id, { reason: 'match_created' });
    res.status(201).json({ match: await getMatchDetail(match.id) });
  } catch (e) {
    next(e);
  }
});

router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    res.json({ match: await getMatchDetail(Number(req.params.id)) });
  } catch (e) {
    next(e);
  }
});

router.post('/:id/join', requireAuth, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const match = await prisma.match.findUnique({ where: { id }, include: { players: true } });
    if (!match) throw new ApiError(404, 'MATCH_NOT_FOUND', 'Match not found');
    if (match.status === 'CANCELLED') throw new ApiError(409, 'MATCH_CANCELLED', 'This match was cancelled');
    if (match.scheduledAt < new Date()) throw new ApiError(409, 'MATCH_STARTED', 'This match has already started');
    if (match.players.some((p) => p.userId === req.user.id)) {
      throw new ApiError(409, 'ALREADY_JOINED', 'You are already in this match');
    }
    if (match.players.length >= match.playerLimit) throw new ApiError(409, 'MATCH_FULL', 'This match is full');
    if (await hasScheduleConflict(req.user.id, match.scheduledAt, match.durationMin, match.id)) {
      throw new ApiError(409, 'SCHEDULE_CONFLICT', 'You have another match that overlaps with this time');
    }

    const becomesFull = match.players.length + 1 >= match.playerLimit;
    try {
      await prisma.$transaction([
        prisma.matchPlayer.create({ data: { matchId: id, userId: req.user.id } }),
        prisma.activity.create({ data: { userId: req.user.id, type: 'MATCH_JOINED', matchId: id } }),
        ...(becomesFull
          ? [prisma.match.update({ where: { id }, data: { status: 'FULL' } })]
          : []),
      ]);
    } catch (e) {
      // Unique constraint raced us - joining twice is a safe no-op error, not a duplicate row.
      if (e.code === 'P2002') throw new ApiError(409, 'ALREADY_JOINED', 'You are already in this match');
      throw e;
    }

    emitMatchUpdate(id, { reason: 'player_joined' });
    res.status(201).json({ match: await getMatchDetail(id) });
  } catch (e) {
    next(e);
  }
});

router.post('/:id/leave', requireAuth, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const match = await prisma.match.findUnique({ where: { id }, include: { players: true } });
    if (!match) throw new ApiError(404, 'MATCH_NOT_FOUND', 'Match not found');
    if (match.creatorId === req.user.id) {
      throw new ApiError(409, 'CREATOR_CANNOT_LEAVE', 'Cancel the match instead of leaving it');
    }
    const entry = match.players.find((p) => p.userId === req.user.id);
    if (!entry) throw new ApiError(409, 'NOT_JOINED', 'You are not in this match');

    await prisma.$transaction([
      prisma.matchPlayer.delete({ where: { id: entry.id } }),
      prisma.activity.create({ data: { userId: req.user.id, type: 'MATCH_LEFT', matchId: id } }),
      ...(match.status === 'FULL'
        ? [prisma.match.update({ where: { id }, data: { status: 'OPEN' } })]
        : []),
    ]);

    emitMatchUpdate(id, { reason: 'player_left' });
    res.json({ match: await getMatchDetail(id) });
  } catch (e) {
    next(e);
  }
});

// Resource-based access control on top of RBAC: creator, community owner, or ADMIN.
router.post('/:id/cancel', requireAuth, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const match = await prisma.match.findUnique({
      where: { id },
      include: { community: { select: { ownerId: true } } },
    });
    if (!match) throw new ApiError(404, 'MATCH_NOT_FOUND', 'Match not found');

    const allowed =
      match.creatorId === req.user.id ||
      req.user.role === 'ADMIN' ||
      (match.community && match.community.ownerId === req.user.id);
    if (!allowed) {
      throw new ApiError(403, 'FORBIDDEN', 'Only the match creator, community owner, or an admin can cancel');
    }

    await prisma.$transaction([
      prisma.matchPlayer.deleteMany({ where: { matchId: id } }),
      prisma.match.update({ where: { id }, data: { status: 'CANCELLED' } }),
    ]);

    emitMatchUpdate(id, { reason: 'match_cancelled' });
    res.json({ match: await getMatchDetail(id) });
  } catch (e) {
    next(e);
  }
});

module.exports = router;
