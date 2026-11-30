const router = require('express').Router();
const prisma = require('../lib/prisma');

// Read-only list of courts for the New match form: grouped by state and city
// on the client. Small list, so everything comes back in one call.
router.get('/', async (_req, res, next) => {
  try {
    const courts = await prisma.court.findMany({
      select: { id: true, name: true, address: true, city: true, state: true },
      orderBy: [{ state: 'asc' }, { city: 'asc' }, { name: 'asc' }],
    });
    res.set('Cache-Control', 'public, max-age=300');
    res.json({ courts });
  } catch (e) {
    next(e);
  }
});

module.exports = router;
