// middleware/validate.js
import { validationResult } from 'express-validator';

export function handleValidation(req, res, next) {

  const errors = validationResult(req);

    if (!errors.isEmpty()) {
    return res.status(400).json({
      error: errors.array()[0].msg,
      errors: errors.array(), // optional, if you want all errors
    });
  }

  return next();
}
