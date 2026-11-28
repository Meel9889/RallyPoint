const { ApiError } = require('./error');

// Validate request body against a Zod schema before it touches business logic.
function validate(schema) {
  return (req, _res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      const detail = parsed.error.issues
        .map((i) => `${i.path.join('.') || 'body'}: ${i.message}`)
        .join('; ');
      return next(new ApiError(400, 'VALIDATION_ERROR', detail));
    }
    req.body = parsed.data;
    next();
  };
}

module.exports = { validate };
