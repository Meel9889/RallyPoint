const router = require('express').Router();
const prisma = require('../lib/prisma');

const DAYS_AHEAD = 14;

// Read-only, no login: upcoming games for the landing page calendar.
// Deliberately shares no player identities, only how many have joined.
router.get('/games', async (_req, res, next) => {
  try {
    const now = Date.now();
    const matches = await prisma.match.findMany({
      where: {
        status: { in: ['OPEN', 'FULL'] },
        scheduledAt: {
          gte: new Date(now - 6 * 60 * 60 * 1000), // keep today's earlier games ("Started")
          lte: new Date(now + DAYS_AHEAD * 24 * 60 * 60 * 1000),
        },
      },
      select: {
        id: true,
        title: true,
        venue: true,
        city: true,
        scheduledAt: true,
        durationMin: true,
        playerLimit: true,
        status: true,
        level: true,
        community: { select: { name: true } },
        _count: { select: { players: true } },
      },
      orderBy: { scheduledAt: 'asc' },
      take: 400,
    });
    res.set('Cache-Control', 'public, max-age=60');
    res.json({
      games: matches.map(({ _count, ...m }) => ({ ...m, playerCount: _count.players })),
    });
  } catch (e) {
    next(e);
  }
});

module.exports = router;
