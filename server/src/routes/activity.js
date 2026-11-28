const router = require('express').Router();
const prisma = require('../lib/prisma');
const { requireAuth } = require('../middleware/auth');

// Append-only activity feed with cursor-based pagination.
router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 20, 50);
    const cursor = req.query.cursor ? Number(req.query.cursor) : null;
    const items = await prisma.activity.findMany({
      where: { userId: req.user.id, ...(cursor ? { id: { lt: cursor } } : {}) },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      include: {
        match: { select: { title: true } },
        community: { select: { name: true } },
      },
    });
    const hasMore = items.length > limit;
    const page = hasMore ? items.slice(0, limit) : items;
    res.json({ activities: page, nextCursor: hasMore ? page[page.length - 1].id : null });
  } catch (e) {
    next(e);
  }
});

module.exports = router;
