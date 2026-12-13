function asyncHandler(fn) {
  return (req, res, next) => {
    if (typeof fn !== 'function') {
      const error = new Error('This action is not available right now.');
      error.status = 500;
      error.public = true;
      next(error);
      return;
    }
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

function httpError(status, message, errors) {
  const error = new Error(message);
  error.status = status;
  if (errors) error.errors = errors;
  return error;
}

module.exports = { asyncHandler, httpError };
