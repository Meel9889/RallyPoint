const { ApiError } = require('./error');

// Validate request body against a Zod schema before it touches business logic.
// With { plain: true } the messages are shown as written in the schema (no
// "field:" prefix), for user-facing forms whose schemas carry their own wording.
function validate(schema, { plain = false } = {}) {
  return (req, _res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      const detail = plain
        ? parsed.error.issues[0].message
        : parsed.error.issues.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`).join('; ');
      return next(new ApiError(400, 'VALIDATION_ERROR', detail));
    }
    req.body = parsed.data;
    next();
  };
}

module.exports = { validate };
