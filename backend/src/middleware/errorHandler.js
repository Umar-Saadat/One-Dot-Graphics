const env = require('../config/env');

function notFound(req, res) {
  res.status(404).json({ success: false, message: 'The requested resource was not found.' });
}

function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  let status = error.status || 500;
  let message = error.message || 'Something went wrong.';

  if (error.code === '23505') {
    status = 409;
    message = 'A record with these details already exists.';
  } else if (error.code === '23503') {
    status = 409;
    message = 'This record is linked to other data and cannot be removed.';
  } else if (error.code === '23514') {
    status = 400;
    message = 'Some values are outside the allowed range.';
  } else if (error.code === '22P02') {
    status = 400;
    message = 'A value has the wrong format.';
  }

  if (status >= 500) console.error(error);
  res.status(status).json({
    success: false,
    message: status >= 500 && env.isProduction && !error.public ? 'Something went wrong.' : message,
    errors: error.errors || undefined,
  });
}

module.exports = { notFound, errorHandler };
