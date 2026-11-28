const { verifyAccess } = require('../utils/jwt');
const { ApiError } = require('./error');

// Authentication: verifies the JWT access token and attaches req.user.
function requireAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(new ApiError(401, 'UNAUTHENTICATED', 'Missing access token'));
  try {
    req.user = verifyAccess(token);
    next();
  } catch {
    next(new ApiError(401, 'UNAUTHENTICATED', 'Invalid or expired access token'));
  }
}

// Authorization (RBAC): requires one of the given roles.
const requireRole =
  (...roles) =>
  (req, _res, next) =>
    roles.includes(req.user?.role)
      ? next()
      : next(new ApiError(403, 'FORBIDDEN', 'Insufficient role'));

module.exports = { requireAuth, requireRole };
