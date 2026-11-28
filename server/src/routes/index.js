const router = require('express').Router();

router.get('/health', (_req, res) => res.json({ ok: true }));
router.use('/auth', require('./auth'));
router.use('/players', require('./players'));
router.use('/matches', require('./matches'));
router.use('/communities', require('./communities'));
router.use('/activity', require('./activity'));

module.exports = router;
