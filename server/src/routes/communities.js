const router = require('express').Router();
const { z } = require('zod');
const prisma = require('../lib/prisma');
const { ApiError } = require('../middleware/error');
const { validate } = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');

router.get('/', requireAuth, async (_req, res, next) => {
  try {
    const communities = await prisma.community.findMany({
      include: {
        _count: { select: { members: true } },
        owner: { include: { profile: { select: { displayName: true } } } },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ communities });
  } catch (e) {
    next(e);
  }
});

router.post(
  '/',
  requireAuth,
  validate(
    z.object({
      name: z.string().min(3).max(80),
      description: z.string().max(300).optional(),
      city: z.string().max(80).optional(),
      lat: z.number().min(-90).max(90).optional(),
      lng: z.number().min(-180).max(180).optional(),
    })
  ),
  async (req, res, next) => {
    try {
      const exists = await prisma.community.findUnique({ where: { name: req.body.name } });
      if (exists) throw new ApiError(409, 'NAME_TAKEN', 'A community with this name already exists');
      const community = await prisma.community.create({
        data: {
          ...req.body,
          ownerId: req.user.id,
          members: { create: { userId: req.user.id } },
        },
      });
      await prisma.activity.create({
        data: { userId: req.user.id, type: 'COMMUNITY_JOINED', communityId: community.id },
      });
      res.status(201).json({ community });
    } catch (e) {
      next(e);
    }
  }
);

router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const community = await prisma.community.findUnique({
      where: { id: Number(req.params.id) },
      include: {
        members: {
          include: { user: { include: { profile: true } } },
          orderBy: { joinedAt: 'asc' },
        },
        _count: { select: { members: true } },
        owner: { include: { profile: { select: { displayName: true } } } },
      },
    });
    if (!community) throw new ApiError(404, 'NOT_FOUND', 'Community not found');

    const matches = await prisma.match.findMany({
      where: {
        communityId: community.id,
        status: { in: ['OPEN', 'FULL'] },
        scheduledAt: { gte: new Date() }, // upcoming only
      },
      include: { players: { select: { userId: true } } },
      orderBy: { scheduledAt: 'asc' },
    });

    res.json({
      community,
      matches: matches.map((m) => ({ ...m, playerCount: m.players.length })),
      isMember: community.members.some((m) => m.userId === req.user.id),
    });
  } catch (e) {
    next(e);
  }
});

router.post('/:id/join', requireAuth, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const community = await prisma.community.findUnique({ where: { id } });
    if (!community) throw new ApiError(404, 'NOT_FOUND', 'Community not found');
    try {
      await prisma.communityMember.create({ data: { communityId: id, userId: req.user.id } });
    } catch (e) {
      if (e.code === 'P2002') throw new ApiError(409, 'ALREADY_MEMBER', 'You are already a member');
      throw e;
    }
    await prisma.activity.create({
      data: { userId: req.user.id, type: 'COMMUNITY_JOINED', communityId: id },
    });
    res.status(201).json({ ok: true });
  } catch (e) {
    next(e);
  }
});

module.exports = router;
