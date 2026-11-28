const router = require('express').Router();
const prisma = require('../lib/prisma');
const { ApiError } = require('../middleware/error');
const { requireAuth } = require('../middleware/auth');
const { haversineKm, boundingBox } = require('../utils/geo');

// Naive geo search: bounding box in SQL, exact haversine in JS.
// PostGIS + GiST index is the production upgrade path.
router.get('/nearby', requireAuth, async (req, res, next) => {
  try {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const radiusKm = Number(req.query.radiusKm) || 25;
    const skill = req.query.skill ? Number(req.query.skill) : null;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'lat and lng query params are required');
    }

    const box = boundingBox(lat, lng, radiusKm);
    const profiles = await prisma.profile.findMany({
      where: {
        userId: { not: req.user.id },
        ...(skill ? { skillLevel: skill } : {}),
        AND: [
          { lat: { gte: box.latMin, lte: box.latMax } },
          { lng: { gte: box.lngMin, lte: box.lngMax } },
        ],
      },
      include: { user: { select: { id: true, createdAt: true } } },
    });

    const players = profiles
      .map((p) => ({
        ...p,
        distanceKm: Math.round(haversineKm(lat, lng, p.lat, p.lng) * 10) / 10,
      }))
      .filter((p) => p.distanceKm <= radiusKm)
      .sort((a, b) => a.distanceKm - b.distanceKm);

    res.json({ players });
  } catch (e) {
    next(e);
  }
});

router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const profile = await prisma.profile.findUnique({ where: { userId: Number(req.params.id) } });
    if (!profile) throw new ApiError(404, 'NOT_FOUND', 'Player not found');
    const matchesPlayed = await prisma.matchPlayer.count({ where: { userId: profile.userId } });
    res.json({ player: { ...profile, matchesPlayed } });
  } catch (e) {
    next(e);
  }
});

module.exports = router;
