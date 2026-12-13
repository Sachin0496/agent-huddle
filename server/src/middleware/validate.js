import { ApiError } from '../utils/ApiError.js';

// Checks req.params / req.query / req.body against zod schemas.
// The parsed (trimmed, defaulted) values land in req.valid.
export function validate(schemas) {
  return (req, _res, next) => {
    req.valid = {};
    for (const part of ['params', 'query', 'body']) {
      if (!schemas[part]) continue;
      const result = schemas[part].safeParse(req[part] ?? {});
      if (!result.success) {
        const details = result.error.issues.map((issue) => ({
          field: issue.path.join('.') || part,
          message: issue.message,
        }));
        return next(ApiError.badRequest('Validation failed', details));
      }
      req.valid[part] = result.data;
    }
    next();
  };
}
