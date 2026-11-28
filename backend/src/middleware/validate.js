/**
 * validate(schema) parses req.body with a zod schema and REPLACES it with the parsed
 * result. Zod strips unknown keys by default, so fake fields like { reward, day, streak,
 * userId } never reach a controller.
 */
const validate = (schema) => (req, res, next) => {
  try {
    req.body = schema.parse(req.body ?? {});
    next();
  } catch (err) {
    next(err);
  }
};

module.exports = { validate };
